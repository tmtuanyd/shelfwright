"use client";

import Link from "next/link";
import { useState } from "react";
import type { CartItem, QuoteLine } from "@/contracts/api";
import { fetchQuote, placeOrder, RequestError } from "@/features/orders/api";
import { idempotencyKeyFor, rememberOrder, saveReceipt } from "@/features/orders/checkout-attempt";
import { DesignLine } from "@/features/orders/DesignLine";
import { useRemote } from "@/features/orders/use-remote";
import { IconButton, primaryButton, QuietButton } from "@/ui/buttons";
import { formatMoney } from "@/ui/format";
import { MinusIcon, PlusIcon } from "@/ui/icons";
import { MessagePage } from "@/ui/Message";
import { SiteHeader } from "@/ui/SiteHeader";
import { MAX_QUANTITY, useCart } from "./store";

export function CartPage() {
  const items = useCart((cart) => cart.items);
  const isLoaded = useCart((cart) => cart.isLoaded);
  if (isLoaded && items.length === 0) {
    return (
      <MessagePage title="Your cart is empty" action={<Link href="/" className={primaryButton}>Design some shelving</Link>}>
        <p>Designs you add stay here, on this device, until you order or remove them.</p>
      </MessagePage>
    );
  }
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 pt-10 pb-24 sm:px-6 lg:pt-16">
        <h1 className="text-3xl font-semibold tracking-[-0.025em]">Cart</h1>
        {isLoaded ? <Contents items={items} /> : <p className="mt-10 text-ink-soft">Opening your cart…</p>}
      </main>
    </>
  );
}

function Contents({ items }: { items: CartItem[] }) {
  const quote = useRemote(JSON.stringify(items), (signal) => fetchQuote(items, signal));
  const lines = new Map(quote.data?.lines.map((line) => [line.design, line]));
  const isStale = quote.isLoading && quote.data !== null;

  return (
    <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_19rem] lg:gap-16">
      <ul className="border-t border-line">
        {items.map((item) => (
          <CartLine key={item.design} item={item} line={lines.get(item.design) ?? null} isStale={isStale} />
        ))}
      </ul>
      <aside aria-label="Summary" className="lg:sticky lg:top-8 lg:self-start">
        {quote.error ? (
          <div role="alert" className="border-l-[3px] border-alert pl-3">
            <p className="font-semibold text-alert">No price yet</p>
            <p className="mb-3 text-sm text-ink-soft">{quote.error.message}</p>
            <QuietButton onClick={quote.retry}>Try again</QuietButton>
          </div>
        ) : (
          <>
            <p className="flex items-baseline justify-between text-lg font-semibold">
              Total
              <output className={`figures text-2xl transition-opacity ${isStale ? "opacity-40" : ""}`}>{quote.data ? formatMoney(quote.data.totalCents) : "…"}</output>
            </p>
            <p className="mt-1 mb-6 text-xs text-ink-soft">Calculated by the server from the designs. Demo prices, no delivery.</p>
            <CheckoutButton
              items={items}
              totalCents={quote.data?.canOrder && !quote.isLoading ? quote.data.totalCents : null}
              isBlocked={quote.data?.canOrder === false}
              onPriceChanged={quote.retry}
            />
          </>
        )}
      </aside>
    </div>
  );
}

function CartLine({ item, line, isStale }: { item: CartItem; line: QuoteLine | null; isStale: boolean }) {
  const setQuantity = useCart((cart) => cart.setQuantity);
  const remove = useCart((cart) => cart.remove);
  const { design, quantity } = item;
  return (
    <DesignLine
      code={design}
      linkLabel="Change the design"
      aside={
        <>
          <p className={`figures text-lg font-semibold transition-opacity ${isStale ? "opacity-40" : ""}`}>{line?.status === "ready" ? formatMoney(line.lineCents) : line ? "Not priced" : "…"}</p>
          {line?.status === "ready" && quantity > 1 && <p className="figures text-xs text-ink-soft">{formatMoney(line.unitCents)} each</p>}
          <div className="mt-2 flex items-center sm:justify-end">
            <IconButton label="One fewer" disabled={quantity === 1} onClick={() => setQuantity(design, quantity - 1)}>
              <MinusIcon />
            </IconButton>
            <span className="figures min-w-8 text-center font-semibold" aria-label={`Quantity ${quantity}`}>
              {quantity}
            </span>
            <IconButton label="One more" disabled={quantity === MAX_QUANTITY} onClick={() => setQuantity(design, quantity + 1)}>
              <PlusIcon />
            </IconButton>
          </div>
          <button type="button" className="mt-1 min-h-8 text-sm underline underline-offset-4 hover:decoration-2" onClick={() => remove(design)}>
            Remove
          </button>
        </>
      }
    >
      {line?.status === "blocked" && <p className="mt-2 text-sm text-alert">{line.reasons[0]}</p>}
      {line?.status === "unreadable" && <p className="mt-2 text-sm text-alert">{line.reason} Remove it to order the rest.</p>}
    </DesignLine>
  );
}

type CheckoutButtonProps = { items: CartItem[]; /** Null while there is no price to agree on. */ totalCents: number | null; isBlocked: boolean; onPriceChanged: () => void };

function CheckoutButton({ items, totalCents, isBlocked, onPriceChanged }: CheckoutButtonProps) {
  const [state, setState] = useState<{ status: "idle" | "working" } | { status: "failed"; message: string }>({ status: "idle" });

  const checkOut = async () => {
    if (totalCents === null) return;
    setState({ status: "working" });
    const request = { items, expectedTotalCents: totalCents };
    try {
      const { order, paymentUrl } = await placeOrder(request, idempotencyKeyFor(request));
      rememberOrder(order.id);
      saveReceipt(order);
      // A full navigation, because the payment page may be on another site.
      window.location.assign(paymentUrl);
    } catch (error) {
      const isKnown = error instanceof RequestError;
      if (isKnown && error.code === "price_changed") onPriceChanged();
      setState({ status: "failed", message: isKnown ? error.message : "The checkout did not start. Try again." });
    }
  };

  return (
    <>
      <button type="button" className={`${primaryButton} w-full`} disabled={totalCents === null || state.status === "working"} onClick={checkOut}>
        {state.status === "working" ? "Opening checkout…" : "Go to checkout"}
      </button>
      <p role="status" className="mt-3 text-sm text-alert empty:hidden">
        {state.status === "failed" ? state.message : isBlocked ? "Fix or remove the marked design first." : null}
      </p>
    </>
  );
}
