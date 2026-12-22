"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { Order } from "@/contracts/api";
import { useCart } from "@/features/cart/store";
import { primaryButton, QuietButton } from "@/ui/buttons";
import { SiteHeader } from "@/ui/SiteHeader";
import { endAttempt } from "./checkout-attempt";
import { OrderError } from "./OrderError";
import { OrderSummary } from "./OrderSummary";
import { useOrder } from "./use-order";

export function OrderPage({ orderId }: { orderId: string }) {
  const { data, error, isLoading, retry } = useOrder(orderId);
  const isCartLoaded = useCart((cart) => cart.isLoaded);
  const status = data?.order.status ?? null;

  useEffect(() => {
    if (!status || status === "awaiting_payment" || !isCartLoaded) return;
    // A cancelled order ends the attempt too, but leaves the cart as it was.
    const wasThisCart = endAttempt(orderId);
    if (wasThisCart && status === "paid") useCart.getState().clear();
  }, [status, isCartLoaded, orderId]);

  if (error && !data) return <OrderError error={error} onRetry={retry} />;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 pt-10 pb-24 sm:px-6 lg:pt-16">
        {data ? <Details order={data.order} isLocalCopy={data.isLocalCopy} isLoading={isLoading} onRefresh={retry} /> : <p className="text-ink-soft">Loading your order…</p>}
      </main>
    </>
  );
}

const TITLES: Record<Order["status"], string> = {
  paid: "Your order is placed",
  awaiting_payment: "Waiting for the payment",
  cancelled: "This order was not paid",
};

function Details({ order, isLocalCopy, isLoading, onRefresh }: { order: Order; isLocalCopy: boolean; isLoading: boolean; onRefresh: () => void }) {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-[-0.025em]">{TITLES[order.status]}</h1>
      <div className="mt-4 mb-8 grid max-w-[60ch] gap-2 text-base text-ink-soft">
        <p>{explain(order)}</p>
        <p className="text-sm">
          Order <span className="figures break-all">{order.id}</span>
        </p>
        {isLocalCopy && <p className="text-sm">The demo server has restarted and forgotten this order, so this is the copy kept in your browser.</p>}
      </div>
      <OrderSummary order={order} />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Next order={order} isLoading={isLoading} onRefresh={onRefresh} />
      </div>
    </>
  );
}

function Next({ order, isLoading, onRefresh }: { order: Order; isLoading: boolean; onRefresh: () => void }) {
  switch (order.status) {
    case "paid":
      return (
        <Link href="/" className={primaryButton}>
          Design another
        </Link>
      );
    case "cancelled":
      return (
        <Link href="/cart" className={primaryButton}>
          Back to the cart
        </Link>
      );
    case "awaiting_payment":
      return (
        <>
          <QuietButton onClick={onRefresh} disabled={isLoading}>
            {isLoading ? "Checking…" : "Check again"}
          </QuietButton>
          <Link href="/cart" className="px-2 py-2 font-medium underline underline-offset-4">
            Back to the cart
          </Link>
        </>
      );
  }
}

function explain({ status, provider }: Order): string {
  switch (status) {
    case "paid":
      return provider === "demo" ? "A demo order: nothing was charged and nothing will be made." : "Paid with a Stripe test card. Nothing was charged and nothing will be made.";
    case "awaiting_payment":
      return "The payment is not confirmed yet. This usually takes a few seconds.";
    case "cancelled":
      return "The payment expired or failed. Your cart is as you left it.";
  }
}
