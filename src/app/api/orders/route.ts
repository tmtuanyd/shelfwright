import { z } from "zod";
import { orderRequestSchema } from "@/contracts/api";
import { getApp } from "@/server/app";
import { ApiError } from "@/server/http/errors";
import { clientKey, limitRate } from "@/server/http/rate-limit";
import { readJson, route } from "@/server/http/route";
import { placeOrder } from "@/server/orders/service";

const ORDERS_PER_MINUTE = 10;

export const POST = route("orders.create", async (request, _context, log) => {
  const idempotencyKey = z.uuid().safeParse(request.headers.get("idempotency-key"));
  if (!idempotencyKey.success) throw new ApiError("invalid_request", "Send a UUID in the Idempotency-Key header.");
  const input = await readJson(request, orderRequestSchema);

  const app = getApp();
  const db = await app.database();
  await limitRate(db, { action: "orders", client: clientKey(request), perMinute: ORDERS_PER_MINUTE });
  const { isNew, ...placed } = await placeOrder(
    { db, payments: app.payments, log },
    { ...input, idempotencyKey: idempotencyKey.data, siteUrl: app.siteUrl ?? new URL(request.url).origin },
  );
  return Response.json(placed, { status: isNew ? 201 : 200 });
});
