import { z } from "zod";
import { MAX_CODE_LENGTH } from "@/domain/code";

/*
 * The HTTP contract. The server validates requests with these schemas, the browser validates
 * responses with them, and /api/openapi.json is generated from them.
 */

// Zod speeds itself up with generated code, which the content security policy rightly forbids.
z.config({ jitless: true });

export const cartItemSchema = z.object({
  design: z.string().min(1).max(MAX_CODE_LENGTH).describe("Design code, as it appears in a share link"),
  quantity: z.int().min(1).max(20),
});

const itemsSchema = z.array(cartItemSchema).min(1).max(20);

export const quoteRequestSchema = z.object({ items: itemsSchema });

const priceLineSchema = z.object({
  id: z.enum(["boards", "fronts", "backs", "finish", "fittings", "workshop"]),
  label: z.string(),
  detail: z.string(),
  cents: z.int(),
});

export const quoteLineSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ready"),
    design: z.string(),
    quantity: z.int(),
    unitCents: z.int(),
    lineCents: z.int(),
    breakdown: z.array(priceLineSchema),
  }),
  z.object({ status: z.literal("blocked"), design: z.string(), quantity: z.int(), reasons: z.array(z.string()) }),
  z.object({ status: z.literal("unreadable"), design: z.string(), quantity: z.int(), reason: z.string() }),
]);

export const quoteSchema = z.object({
  currency: z.literal("eur"),
  priceList: z.string(),
  lines: z.array(quoteLineSchema),
  totalCents: z.int().describe("Sum of the lines that are ready"),
  canOrder: z.boolean(),
});

export const orderRequestSchema = z.object({
  items: itemsSchema,
  expectedTotalCents: z.int().positive().describe("The total the customer saw. Only compared with the server's own total, never charged."),
});

export const orderSchema = z.object({
  id: z.uuid(),
  status: z.enum(["awaiting_payment", "paid", "cancelled"]),
  provider: z.enum(["demo", "stripe"]),
  currency: z.literal("eur"),
  totalCents: z.int(),
  createdAt: z.iso.datetime(),
  lines: z.array(z.object({ design: z.string(), quantity: z.int(), unitCents: z.int(), breakdown: z.array(priceLineSchema) })),
});

export const placedOrderSchema = z.object({
  order: orderSchema,
  paymentUrl: z.string().describe("Where to send the customer to pay"),
});

export const ERROR_STATUS = {
  invalid_request: 400,
  order_not_found: 404,
  price_changed: 409,
  payment_not_allowed: 409,
  request_too_large: 413,
  design_not_buildable: 422,
  idempotency_key_reused: 422,
  rate_limited: 429,
  internal: 500,
  payment_unavailable: 502,
  service_unavailable: 503,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

const errorCodes = Object.keys(ERROR_STATUS) as [ErrorCode, ...ErrorCode[]];

export const errorSchema = z.object({
  error: z.object({ code: z.enum(errorCodes), message: z.string(), requestId: z.string() }),
});

export type CartItem = z.infer<typeof cartItemSchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type QuoteLine = z.infer<typeof quoteLineSchema>;
export type Order = z.infer<typeof orderSchema>;
export type OrderRequest = z.infer<typeof orderRequestSchema>;
export type PlacedOrder = z.infer<typeof placedOrderSchema>;
