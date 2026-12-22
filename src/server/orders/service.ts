import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import type { Order, OrderRequest, PlacedOrder } from "@/contracts/api";
import type { Database } from "../db/client";
import { orderLines, orders, paymentEvents } from "../db/schema";
import { ApiError } from "../http/errors";
import type { Logger } from "../http/log";
import type { PaymentEvent, PaymentProvider } from "../payments/provider";
import { quote } from "./quote";

type Dependencies = { db: Database; payments: PaymentProvider; log: Logger };
type OrderRow = typeof orders.$inferSelect;
type LineRow = typeof orderLines.$inferSelect;

/**
 * Creates an order and starts its payment. Repeating the call with the same key returns the
 * same order, whether the first call finished, failed half-way or is still running.
 */
export async function placeOrder(
  { db, payments, log }: Dependencies,
  input: OrderRequest & { idempotencyKey: string; siteUrl: string },
): Promise<PlacedOrder & { isNew: boolean }> {
  const requestHash = hashRequest(input);
  const earlier = await findByKey(db, input.idempotencyKey);
  const { row, isNew } = earlier ? { row: earlier, isNew: false } : await insertOrder(db, payments, input, requestHash);
  if (row.requestHash !== requestHash) {
    throw new ApiError("idempotency_key_reused", "This checkout was already used for a different cart. Start the checkout again.");
  }

  const order = await loadOrder(db, row);
  // A settled order has nothing left to pay, so a repeat leads to the order itself.
  if (order.status !== "awaiting_payment") return { order, paymentUrl: `/orders/${order.id}`, isNew };
  if (row.paymentUrl) return { order, paymentUrl: row.paymentUrl, isNew };

  const payment = await payments.startPayment(order, input.siteUrl).catch((cause: unknown) => {
    throw new ApiError("payment_unavailable", "The payment page did not open. Nothing was charged. Try again in a moment.", { cause });
  });
  await db.update(orders).set({ paymentRef: payment.ref, paymentUrl: payment.url }).where(eq(orders.id, order.id));
  log.info("order_placed", { orderId: order.id, totalCents: order.totalCents, provider: order.provider, isNew });
  return { order, paymentUrl: payment.url, isNew };
}

async function insertOrder(
  db: Database,
  payments: PaymentProvider,
  input: OrderRequest & { idempotencyKey: string },
  requestHash: string,
): Promise<{ row: OrderRow; isNew: boolean }> {
  const priced = quote(input.items);
  const lines = priced.lines.map((line) => {
    if (line.status === "ready") return line;
    throw new ApiError("design_not_buildable", line.status === "blocked" ? (line.reasons[0] ?? "This design cannot be built.") : line.reason);
  });
  if (priced.totalCents !== input.expectedTotalCents) {
    throw new ApiError("price_changed", "The price changed since you opened the cart. Check the new total, then try again.");
  }

  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(orders)
      .values({
        id: randomUUID(),
        idempotencyKey: input.idempotencyKey,
        requestHash,
        provider: payments.id,
        currency: priced.currency,
        totalCents: priced.totalCents,
        priceList: priced.priceList,
      })
      .onConflictDoNothing({ target: orders.idempotencyKey })
      .returning();
    if (!row) {
      // Another request with this key won the race. The insert waited for it, so its row is visible.
      const winner = await findByKey(tx, input.idempotencyKey);
      if (!winner) throw new Error("Order missing after an idempotency conflict");
      return { row: winner, isNew: false };
    }
    await tx.insert(orderLines).values(
      lines.map((line, position) => ({
        orderId: row.id,
        position,
        designCode: line.design,
        quantity: line.quantity,
        unitCents: line.unitCents,
        breakdown: line.breakdown,
      })),
    );
    return { row, isNew: true };
  });
}

/** Reads an order. While payment is open it also asks the provider, in case a webhook is late or lost. */
export async function getOrder({ db, payments, log }: Dependencies, orderId: string): Promise<Order> {
  const row = await findById(db, orderId);
  if (row.status !== "awaiting_payment" || !row.paymentRef || row.provider !== payments.id) return loadOrder(db, row);

  const event = await payments.checkPayment(row.paymentRef).catch((error: unknown) => {
    log.error("payment_check_failed", error, { orderId });
    return null;
  });
  if (!event) return loadOrder(db, row);
  await applyPayment({ db, log }, event);
  return loadOrder(db, await findById(db, orderId));
}

/** The demo's stand-in for a payment. Refused for orders that really go through Stripe. */
export async function confirmDemoPayment({ db, log }: Pick<Dependencies, "db" | "log">, orderId: string): Promise<Order> {
  const row = await findById(db, orderId);
  if (row.provider !== "demo") throw new ApiError("payment_not_allowed", "This order is paid through Stripe.");
  await applyPayment({ db, log }, { id: `demo:${row.id}`, orderId: row.id, outcome: "paid", amountCents: row.totalCents, currency: row.currency });
  return loadOrder(db, await findById(db, orderId));
}

/**
 * Applies payment news once. Messages may arrive twice, late or out of order: the event table
 * drops repeats, and an order only ever leaves `awaiting_payment`, so a late "expired" cannot
 * undo a payment.
 */
export async function applyPayment({ db, log }: Pick<Dependencies, "db" | "log">, event: PaymentEvent): Promise<void> {
  await db.transaction(async (tx) => {
    const order = await findById(tx, event.orderId);
    const isExpectedAmount = event.amountCents === order.totalCents && event.currency === order.currency;
    if (event.outcome === "paid" && !isExpectedAmount) {
      log.error("payment_amount_mismatch", `expected ${order.totalCents}, got ${event.amountCents}`, { orderId: order.id, eventId: event.id });
      return;
    }

    const [firstTime] = await tx
      .insert(paymentEvents)
      .values({ id: event.id, orderId: order.id, outcome: event.outcome })
      .onConflictDoNothing()
      .returning({ id: paymentEvents.id });
    if (!firstTime) return;

    const changed = await tx
      .update(orders)
      .set({ status: event.outcome, paidAt: event.outcome === "paid" ? new Date() : null })
      .where(and(eq(orders.id, order.id), eq(orders.status, "awaiting_payment")))
      .returning({ id: orders.id });
    log.info("payment_applied", { orderId: order.id, eventId: event.id, outcome: event.outcome, changed: changed.length > 0 });
  });
}

type Reader = Pick<Database, "select">;

async function findByKey(db: Reader, idempotencyKey: string): Promise<OrderRow | null> {
  const [row] = await db.select().from(orders).where(eq(orders.idempotencyKey, idempotencyKey));
  return row ?? null;
}

async function findById(db: Reader, orderId: string): Promise<OrderRow> {
  const [row] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!row) throw new ApiError("order_not_found", "There is no order with this number.");
  return row;
}

async function loadOrder(db: Reader, row: OrderRow): Promise<Order> {
  const lines = await db.select().from(orderLines).where(eq(orderLines.orderId, row.id)).orderBy(asc(orderLines.position));
  return toOrder(row, lines);
}

function toOrder(row: OrderRow, lines: LineRow[]): Order {
  return {
    id: row.id,
    status: row.status,
    provider: row.provider,
    currency: "eur",
    totalCents: row.totalCents,
    createdAt: row.createdAt.toISOString(),
    lines: lines.map(({ designCode, quantity, unitCents, breakdown }) => ({ design: designCode, quantity, unitCents, breakdown })),
  };
}

function hashRequest({ items, expectedTotalCents }: OrderRequest): string {
  const canonical = JSON.stringify([expectedTotalCents, items.map((item) => [item.design, item.quantity])]);
  return createHash("sha256").update(canonical).digest("hex");
}
