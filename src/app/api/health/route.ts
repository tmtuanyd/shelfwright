import { sql } from "drizzle-orm";
import { getApp } from "@/server/app";
import { ApiError } from "@/server/http/errors";
import { route } from "@/server/http/route";

export const GET = route("health", async () => {
  const app = getApp();
  try {
    const db = await app.database();
    await db.execute(sql`select 1`);
  } catch (cause) {
    throw new ApiError("service_unavailable", "The database does not answer.", { cause });
  }
  return Response.json({ status: "ok", storage: app.storage, payments: app.payments.id });
});
