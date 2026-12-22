"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { primaryButton } from "@/ui/buttons";
import { SiteHeader } from "@/ui/SiteHeader";
import { payDemoOrder, RequestError } from "./api";
import { findReceipt, saveReceipt } from "./checkout-attempt";
import { OrderError } from "./OrderError";
import { OrderSummary } from "./OrderSummary";
import { useOrder } from "./use-order";

/** Stands where Stripe's payment page would be. It asks for nothing and says what it is. */
export function DemoCheckout({ orderId }: { orderId: string }) {
  const router = useRouter();
  const { data, error, retry } = useOrder(orderId);
  const [state, setState] = useState<{ status: "idle" | "working" } | { status: "failed"; message: string }>({ status: "idle" });

  if (error && !data) return <OrderError error={error} onRetry={retry} />;

  const confirm = async () => {
    setState({ status: "working" });
    try {
      saveReceipt(await payDemoOrder(orderId));
      router.push(`/orders/${orderId}`);
    } catch (cause) {
      const copy = findReceipt(orderId);
      if (cause instanceof RequestError && cause.code === "order_not_found" && copy) {
        // The server restarted between the two steps and forgot this demo order.
        saveReceipt({ ...copy, status: "paid" });
        router.push(`/orders/${orderId}`);
        return;
      }
      setState({ status: "failed", message: cause instanceof RequestError ? cause.message : "The order was not placed. Try again." });
    }
  };

  const isSettled = data !== null && data.order.status !== "awaiting_payment";
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 pt-10 pb-24 sm:px-6 lg:pt-16">
        <h1 className="text-3xl font-semibold tracking-[-0.025em]">Demo checkout</h1>
        <p className="mt-4 mb-8 max-w-[56ch] rounded-lg bg-mark px-4 py-3 font-medium text-on-mark">
          This is a demonstration. No money moves, no card is asked for, and no shelving will arrive.
        </p>
        {data ? <OrderSummary order={data.order} /> : <p className="text-ink-soft">Loading your order…</p>}
        <div className="mt-4 flex flex-wrap items-center gap-5">
          {isSettled ? (
            <Link href={`/orders/${orderId}`} className={primaryButton}>
              See the order
            </Link>
          ) : (
            <button type="button" className={primaryButton} disabled={!data || state.status === "working"} onClick={confirm}>
              {state.status === "working" ? "Placing the order…" : "Place demo order"}
            </button>
          )}
          <Link href="/cart" className="py-2 font-medium underline underline-offset-4">
            Back to the cart
          </Link>
        </div>
        <p role="alert" className="mt-4 text-sm text-alert empty:hidden">
          {state.status === "failed" && state.message}
        </p>
      </main>
    </>
  );
}
