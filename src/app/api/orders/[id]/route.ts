import { getApp } from "@/server/app";
import { route } from "@/server/http/route";
import { getOrder } from "@/server/orders/service";
import { orderIdFrom } from "./order-id";

export const GET = route("orders.get", async (_request, context: RouteContext<"/api/orders/[id]">, log) => {
  const app = getApp();
  const db = await app.database();
  return Response.json(await getOrder({ db, payments: app.payments, log }, await orderIdFrom(context)));
});
