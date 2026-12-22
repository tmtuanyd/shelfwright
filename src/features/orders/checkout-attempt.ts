import { z } from "zod";
import { orderSchema, type Order, type OrderRequest } from "@/contracts/api";

const ATTEMPT_KEY = "shelfwright-checkout";
const RECEIPT_KEY = "shelfwright-receipts";
const KEPT_RECEIPTS = 5;

const attemptSchema = z.object({ fingerprint: z.string(), key: z.uuid(), orderId: z.uuid().nullable() });
type Attempt = z.infer<typeof attemptSchema>;

function readAttempt(): Attempt | null {
  const saved = attemptSchema.safeParse(readJson(sessionStorage, ATTEMPT_KEY));
  return saved.success ? saved.data : null;
}

/**
 * One key per cart and total, kept until the order is settled. Clicking twice, retrying after a
 * timeout or coming back from the payment page all send the same key, and the server then
 * returns the same order.
 */
export function idempotencyKeyFor(order: OrderRequest): string {
  const fingerprint = JSON.stringify(order);
  const attempt = readAttempt();
  if (attempt?.fingerprint === fingerprint) return attempt.key;
  const key = crypto.randomUUID();
  writeJson(sessionStorage, ATTEMPT_KEY, { fingerprint, key, orderId: null } satisfies Attempt);
  return key;
}

export function rememberOrder(orderId: string): void {
  const attempt = readAttempt();
  if (attempt) writeJson(sessionStorage, ATTEMPT_KEY, { ...attempt, orderId } satisfies Attempt);
}

/**
 * Closes the attempt that led to this order. Returns false for any other order, so opening an
 * old order page does not empty a new cart.
 */
export function endAttempt(orderId: string): boolean {
  if (readAttempt()?.orderId !== orderId) return false;
  writeJson(sessionStorage, ATTEMPT_KEY, null);
  return true;
}

/**
 * A copy of recent orders in this browser. Without DATABASE_URL the server keeps orders only in
 * memory, and may have forgotten one by the time its page is reloaded.
 */
export function saveReceipt(order: Order): void {
  const others = readReceipts().filter((receipt) => receipt.id !== order.id);
  writeJson(localStorage, RECEIPT_KEY, [order, ...others].slice(0, KEPT_RECEIPTS));
}

export function findReceipt(id: string): Order | null {
  return readReceipts().find((receipt) => receipt.id === id) ?? null;
}

function readReceipts(): Order[] {
  const saved = z.array(orderSchema).safeParse(readJson(localStorage, RECEIPT_KEY));
  return saved.success ? saved.data : [];
}

function readJson(storage: Storage, key: string): unknown {
  try {
    return JSON.parse(storage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function writeJson(storage: Storage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Full or blocked storage only costs the convenience described above.
  }
}
