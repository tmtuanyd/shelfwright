import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { PriceLine } from "@/domain/price";

export const orderStatus = pgEnum("order_status", ["awaiting_payment", "paid", "cancelled"]);
export const paymentProvider = pgEnum("payment_provider", ["demo", "stripe"]);

export const orders = pgTable(
  "orders",
  {
    /** Random, and the only key to the order page. No name, address or email is stored here. */
    id: uuid().primaryKey(),
    /** Chosen by the browser per checkout attempt. The unique constraint is what stops double orders. */
    idempotencyKey: uuid("idempotency_key").notNull().unique(),
    /** Tells a repeated request from a different one that reuses the key by mistake. */
    requestHash: text("request_hash").notNull(),
    status: orderStatus().notNull().default("awaiting_payment"),
    provider: paymentProvider().notNull(),
    currency: text().notNull(),
    totalCents: integer("total_cents").notNull(),
    priceList: text("price_list").notNull(),
    /** Stripe session id. Null until the session exists, and always null for demo orders. */
    paymentRef: text("payment_ref").unique(),
    paymentUrl: text("payment_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (table) => [
    check("orders_total_positive", sql`${table.totalCents} > 0`),
    check("orders_paid_at_matches_status", sql`(${table.status} = 'paid') = (${table.paidAt} is not null)`),
  ],
);

/** What was sold, frozen: later price changes must not alter an order. */
export const orderLines = pgTable(
  "order_lines",
  {
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    designCode: text("design_code").notNull(),
    quantity: integer().notNull(),
    unitCents: integer("unit_cents").notNull(),
    breakdown: jsonb().$type<PriceLine[]>().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.orderId, table.position] }),
    check("order_lines_quantity", sql`${table.quantity} between 1 and 20`),
    check("order_lines_price_positive", sql`${table.unitCents} > 0`),
  ],
);

/** One row per payment message handled, so a message delivered twice is applied once. */
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: text().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    outcome: text().notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("payment_events_order_id").on(table.orderId), check("payment_events_outcome", sql`${table.outcome} in ('paid', 'cancelled')`)],
);

/** Fixed-window counters, kept in the database so every server instance sees the same count. */
export const rateLimits = pgTable(
  "rate_limits",
  {
    bucket: text().notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    hits: integer().notNull(),
  },
  (table) => [primaryKey({ columns: [table.bucket, table.windowStart] }), index("rate_limits_window_start").on(table.windowStart)],
);
