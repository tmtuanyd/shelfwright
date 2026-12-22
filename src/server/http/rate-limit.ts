import "server-only";
import { createHash } from "node:crypto";
import { lt, sql } from "drizzle-orm";
import type { Database } from "../db/client";
import { rateLimits } from "../db/schema";
import { ApiError } from "./errors";

const WINDOW_MS = 60_000;

/** Counts a hit in the current minute and rejects it once the limit is passed. */
export async function limitRate(db: Database, options: { action: string; client: string; perMinute: number }): Promise<void> {
  const windowStart = new Date(Math.floor(Date.now() / WINDOW_MS) * WINDOW_MS);
  const bucket = `${options.action}:${options.client}`;
  const [row] = await db
    .insert(rateLimits)
    .values({ bucket, windowStart, hits: 1 })
    .onConflictDoUpdate({ target: [rateLimits.bucket, rateLimits.windowStart], set: { hits: sql`${rateLimits.hits} + 1` } })
    .returning({ hits: rateLimits.hits });

  const isFirstHit = row?.hits === 1;
  if (isFirstHit) await db.delete(rateLimits).where(lt(rateLimits.windowStart, new Date(windowStart.getTime() - WINDOW_MS)));
  if ((row?.hits ?? 0) > options.perMinute) {
    throw new ApiError("rate_limited", "Too many orders in a short time. Wait a minute, then try again.");
  }
}

/** A hash of the visitor's address, so the address itself is never stored. */
export function clientKey(request: Request): string {
  // The last forwarded entry is the one added by our own proxy. Earlier ones can be forged.
  const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "unknown";
  return createHash("sha256").update(address).digest("hex").slice(0, 32);
}
