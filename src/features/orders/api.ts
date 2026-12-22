import type { z } from "zod";
import { errorSchema, orderSchema, placedOrderSchema, quoteSchema, type CartItem, type ErrorCode, type Order, type OrderRequest, type PlacedOrder, type Quote } from "@/contracts/api";

/** A failed request, with a message that can be shown as it is. */
export class RequestError extends Error {
  constructor(
    readonly code: ErrorCode | "offline",
    message: string,
  ) {
    super(message);
    this.name = "RequestError";
  }
}

const TIMEOUT_MS = 20_000;

async function request<Schema extends z.ZodType>(path: string, schema: Schema, init: RequestInit = {}): Promise<z.infer<Schema>> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  const response = await fetch(path, { ...init, signal }).catch((error: unknown) => {
    if (init.signal?.aborted) throw error;
    throw new RequestError("offline", "The shop did not answer. Check your connection, then try again.");
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const failure = errorSchema.safeParse(body);
    if (failure.success) throw new RequestError(failure.data.error.code, failure.data.error.message);
    throw new RequestError("internal", "The shop answered with an error. Try again in a moment.");
  }
  return schema.parse(body);
}

function post(body: unknown, headers: Record<string, string> = {}): RequestInit {
  return { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) };
}

export function fetchQuote(items: CartItem[], signal: AbortSignal): Promise<Quote> {
  return request("/api/quotes", quoteSchema, { ...post({ items }), signal });
}

export function placeOrder(order: OrderRequest, idempotencyKey: string): Promise<PlacedOrder> {
  return request("/api/orders", placedOrderSchema, post(order, { "idempotency-key": idempotencyKey }));
}

export function fetchOrder(id: string, signal: AbortSignal): Promise<Order> {
  return request(`/api/orders/${id}`, orderSchema, { signal });
}

export function payDemoOrder(id: string): Promise<Order> {
  return request(`/api/orders/${id}/demo-payment`, orderSchema, post({}));
}
