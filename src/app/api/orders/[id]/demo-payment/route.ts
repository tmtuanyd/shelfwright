import { getApp } from "@/server/app";
import { route } from "@/server/http/route";
import { confirmDemoPayment } from "@/server/orders/service";
import { orderIdFrom } from "../order-id";

export const POST = route("orders.demo-payment", async (_request, context: RouteContext<"/api/orders/[id]/demo-payment">, log) => {
  const db = await getApp().database();
  return Response.json(await confirmDemoPayment({ db, log }, await orderIdFrom(context)));
});
