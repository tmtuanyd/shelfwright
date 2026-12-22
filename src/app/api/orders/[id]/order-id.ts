import { z } from "zod";
import { ApiError } from "@/server/http/errors";

/** A malformed id is an order that does not exist, not a database error. */
export async function orderIdFrom(context: { params: Promise<{ id: string }> }): Promise<string> {
  const id = z.uuid().safeParse((await context.params).id);
  if (!id.success) throw new ApiError("order_not_found", "There is no order with this number.");
  return id.data;
}
