import type { Metadata } from "next";
import { OrderPage } from "@/features/orders/OrderPage";

// The address is the only key to an order, so it must not leak to other sites.
export const metadata: Metadata = { title: "Order", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ params }: PageProps<"/orders/[id]">) {
  return <OrderPage orderId={(await params).id} />;
}
