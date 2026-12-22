import type { Order } from "@/contracts/api";

export type PaymentOutcome = "paid" | "cancelled";

/** News about a payment, from a webhook, a direct check or the demo page. */
export type PaymentEvent = {
  /** Unique per piece of news. Handling the same id twice has no further effect. */
  id: string;
  orderId: string;
  outcome: PaymentOutcome;
  amountCents: number;
  currency: string;
};

/** What the order service needs from a way to pay. Stripe and the demo both fit behind it. */
export interface PaymentProvider {
  readonly id: Order["provider"];
  /** Must return the same payment when called again for the same order. */
  startPayment(order: Order, siteUrl: string): Promise<{ ref: string | null; url: string }>;
  /** Asks how a started payment stands. Null means it is not decided yet. */
  checkPayment(ref: string): Promise<PaymentEvent | null>;
}

export const demoPayments: PaymentProvider = {
  id: "demo",
  startPayment: async (order) => ({ ref: null, url: `/checkout/demo/${order.id}` }),
  checkPayment: async () => null,
};
