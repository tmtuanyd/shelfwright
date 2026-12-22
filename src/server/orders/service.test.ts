import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import Stripe from "stripe";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { OrderRequest } from "@/contracts/api";
import { encodeDesign } from "@/domain/code";
import { priceDesign } from "@/domain/price";
import { STARTERS } from "@/domain/starters";
import { connectPostgres, openTemporaryDatabase, type Database } from "../db/client";
import type * as schema from "../db/schema";
import { orders, paymentEvents } from "../db/schema";
import { clientKey, limitRate } from "../http/rate-limit";
import type { Logger } from "../http/log";
import { demoPayments, type PaymentEvent, type PaymentProvider } from "../payments/provider";
import { isTestKey, readStripeWebhook, sessionParams, stripePayments } from "../payments/stripe";
import { quote } from "./quote";
import { applyPayment, confirmDemoPayment, getOrder, placeOrder } from "./service";

/*
 * These run against a real Postgres engine: in memory by default, or the server named in
 * TEST_DATABASE_URL, which CI uses to test races between connections.
 */

const { design } = STARTERS[0];
const code = encodeDesign(design);
const unitCents = priceDesign(design).totalCents;
const cart: OrderRequest = { items: [{ design: code, quantity: 2 }], expectedTotalCents: 2 * unitCents };
const siteUrl = "https://shop.test";

let db: Database;
const log = { info: vi.fn(), error: vi.fn() } satisfies Logger;

beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    db = await openTemporaryDatabase();
    return;
  }
  db = await connectPostgres(url);
  await migrate(db as NodePgDatabase<typeof schema>, { migrationsFolder: "drizzle" });
}, 30_000);

beforeEach(async () => {
  vi.clearAllMocks();
  await db.execute(sql`truncate orders, order_lines, payment_events, rate_limits`);
});

function place(overrides: Partial<Parameters<typeof placeOrder>[1]> = {}, payments: PaymentProvider = demoPayments) {
  return placeOrder({ db, payments, log }, { ...cart, idempotencyKey: randomUUID(), siteUrl, ...overrides });
}

describe("quote", () => {
  it("prices from the design and flags what cannot be ordered", () => {
    const wobbly = code.replaceAll(/[ODW]/g, (letter) => letter.toLowerCase());
    const result = quote([{ design: code, quantity: 2 }, { design: wobbly, quantity: 1 }, { design: "nonsense", quantity: 1 }]);
    expect(result.lines.map((line) => line.status)).toEqual(["ready", "blocked", "unreadable"]);
    expect(result).toMatchObject({ totalCents: 2 * unitCents, canOrder: false });
  });
});

describe("placing an order", () => {
  it("stores the server's price and leads to payment", async () => {
    const { order, paymentUrl, isNew } = await place();
    expect(isNew).toBe(true);
    expect(order).toMatchObject({ status: "awaiting_payment", totalCents: 2 * unitCents, lines: [{ design: code, unitCents, quantity: 2 }] });
    expect(paymentUrl).toBe(`/checkout/demo/${order.id}`);
  });

  it("refuses a total that is not the server's own", async () => {
    await expect(place({ expectedTotalCents: 1 })).rejects.toMatchObject({ code: "price_changed" });
    expect(await db.select().from(orders)).toEqual([]);
  });

  it("refuses a design that cannot be built", async () => {
    const items = [{ design: code.replaceAll(/[ODW]/g, (letter) => letter.toLowerCase()), quantity: 1 }];
    await expect(place({ items })).rejects.toMatchObject({ code: "design_not_buildable" });
  });

  it("creates one order when the same request arrives five times at once", async () => {
    const idempotencyKey = randomUUID();
    const placed = await Promise.all(Array.from({ length: 5 }, () => place({ idempotencyKey })));
    expect(new Set(placed.map(({ order }) => order.id)).size).toBe(1);
    expect(placed.filter(({ isNew }) => isNew)).toHaveLength(1);
    expect(await db.select().from(orders)).toHaveLength(1);
  });

  it("refuses a key that was used for a different cart", async () => {
    const idempotencyKey = randomUUID();
    await place({ idempotencyKey });
    const other = place({ idempotencyKey, items: [{ design: code, quantity: 1 }], expectedTotalCents: unitCents });
    await expect(other).rejects.toMatchObject({ code: "idempotency_key_reused" });
  });

  it("picks up the same order after the payment service failed", async () => {
    const startPayment = vi.fn<PaymentProvider["startPayment"]>().mockRejectedValueOnce(new Error("timeout")).mockResolvedValue({ ref: "cs_1", url: "https://pay.test" });
    const flaky: PaymentProvider = { ...demoPayments, id: "stripe", startPayment };
    const idempotencyKey = randomUUID();
    await expect(place({ idempotencyKey }, flaky)).rejects.toMatchObject({ code: "payment_unavailable" });
    const { paymentUrl, isNew } = await place({ idempotencyKey }, flaky);
    expect({ paymentUrl, isNew }).toEqual({ paymentUrl: "https://pay.test", isNew: false });
    expect(await db.select().from(orders)).toHaveLength(1);
  });

  it("sends a repeat of a paid order to the order, not to payment", async () => {
    const idempotencyKey = randomUUID();
    const { order } = await place({ idempotencyKey });
    await confirmDemoPayment({ db, log }, order.id);
    expect((await place({ idempotencyKey })).paymentUrl).toBe(`/orders/${order.id}`);
  });
});

describe("payment news", () => {
  const paid = (orderId: string, id = "evt_paid"): PaymentEvent => ({ id, orderId, outcome: "paid", amountCents: 2 * unitCents, currency: "eur" });
  const read = (orderId: string) => getOrder({ db, payments: demoPayments, log }, orderId);

  it("applies a message once, however often it is delivered", async () => {
    const { order } = await place();
    await Promise.all([1, 2, 3].map(() => applyPayment({ db, log }, paid(order.id))));
    expect((await read(order.id)).status).toBe("paid");
    expect(await db.select().from(paymentEvents)).toHaveLength(1);
  });

  it("keeps an order paid when an older message arrives late", async () => {
    const { order } = await place();
    await applyPayment({ db, log }, paid(order.id));
    await applyPayment({ db, log }, { ...paid(order.id, "evt_expired"), outcome: "cancelled" });
    expect((await read(order.id)).status).toBe("paid");
  });

  it("does not accept a payment of the wrong amount", async () => {
    const { order } = await place();
    await applyPayment({ db, log }, { ...paid(order.id), amountCents: 1 });
    expect((await read(order.id)).status).toBe("awaiting_payment");
    expect(log.error).toHaveBeenCalledWith("payment_amount_mismatch", expect.anything(), expect.anything());
  });

  it("does not let the demo button settle a Stripe order", async () => {
    const stripe: PaymentProvider = { id: "stripe", startPayment: async () => ({ ref: "cs_2", url: "https://pay.test" }), checkPayment: async () => null };
    const { order } = await place({}, stripe);
    await expect(confirmDemoPayment({ db, log }, order.id)).rejects.toMatchObject({ code: "payment_not_allowed" });
  });

  it("asks the provider when the webhook has not arrived, and survives its failure", async () => {
    const checkPayment = vi.fn<PaymentProvider["checkPayment"]>().mockRejectedValueOnce(new Error("down"));
    const stripe: PaymentProvider = { id: "stripe", startPayment: async () => ({ ref: "cs_3", url: "https://pay.test" }), checkPayment };
    const { order } = await place({}, stripe);
    checkPayment.mockResolvedValue(paid(order.id, "check:cs_3"));
    expect((await getOrder({ db, payments: stripe, log }, order.id)).status).toBe("awaiting_payment");
    expect((await getOrder({ db, payments: stripe, log }, order.id)).status).toBe("paid");
  });
});

describe("Stripe", () => {
  const stripe = new Stripe("sk_test_unused");
  const secret = "whsec_test";
  const webhook = (type: string, session: object) => JSON.stringify({ id: "evt_1", object: "event", type, data: { object: session } });
  const session = { id: "cs_1", metadata: { orderId: "o1" }, payment_status: "paid", status: "complete", amount_total: 500, currency: "eur" };
  const receive = (body: string, signedBody = body) =>
    readStripeWebhook({ stripe, body, secret, signature: stripe.webhooks.generateTestHeaderString({ payload: signedBody, secret }) });

  it("reads a signed message", () => {
    expect(receive(webhook("checkout.session.completed", session))).toEqual({ id: "evt_1", orderId: "o1", outcome: "paid", amountCents: 500, currency: "eur" });
  });

  it("rejects a message whose body was changed after signing", () => {
    const body = webhook("checkout.session.completed", session);
    expect(() => receive(body.replace("500", "900"), body)).toThrow();
  });

  it("does not treat an unfinished bank transfer as paid", () => {
    expect(receive(webhook("checkout.session.completed", { ...session, payment_status: "unpaid" }))).toBeNull();
    expect(receive(webhook("checkout.session.async_payment_failed", { ...session, payment_status: "unpaid" }))).toMatchObject({ outcome: "cancelled" });
  });

  it("charges the stored prices and names the order in the idempotency key", async () => {
    const { order } = await place();
    const create = vi.fn(async (params: Stripe.Checkout.SessionCreateParams, options: Stripe.RequestOptions) => ({ id: "cs_9", url: "https://stripe.test", params, options }));
    const provider = stripePayments({ checkout: { sessions: { create } } } as unknown as Stripe);
    await expect(provider.startPayment(order, siteUrl)).resolves.toEqual({ ref: "cs_9", url: "https://stripe.test" });
    expect(create.mock.calls[0]?.[1]).toEqual({ idempotencyKey: `order-${order.id}` });
    expect(sessionParams(order, siteUrl).line_items).toMatchObject([{ quantity: 2, price_data: { unit_amount: unitCents, currency: "eur" } }]);
  });

  it("accepts test keys only", () => {
    expect([isTestKey("sk_test_1"), isTestKey("rk_test_1"), isTestKey("sk_live_1")]).toEqual([true, true, false]);
  });
});

describe("rate limit", () => {
  it("lets the allowed number through, per client", async () => {
    const hit = (client: string) => limitRate(db, { action: "orders", client, perMinute: 2 });
    await hit("a");
    await hit("a");
    await expect(hit("a")).rejects.toMatchObject({ code: "rate_limited" });
    await expect(hit("b")).resolves.toBeUndefined();
  });

  it("ignores forwarded addresses a visitor can forge", () => {
    const key = (forwarded: string) => clientKey(new Request(siteUrl, { headers: { "x-forwarded-for": forwarded } }));
    expect(key("1.1.1.1, 9.9.9.9")).toBe(key("2.2.2.2, 9.9.9.9"));
  });
});
