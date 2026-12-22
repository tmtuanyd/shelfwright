import type { Metadata } from "next";
import { DemoCheckout } from "@/features/orders/DemoCheckout";

export const metadata: Metadata = { title: "Demo checkout", robots: { index: false } };

export default async function Page({ params }: PageProps<"/checkout/demo/[id]">) {
  return <DemoCheckout orderId={(await params).id} />;
}
