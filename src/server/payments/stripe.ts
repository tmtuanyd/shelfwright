import "server-only";
import Stripe from "stripe";
import type { Order } from "@/contracts/api";
import { FINISHES } from "@/domain/catalog";
import { decodeDesign } from "@/domain/code";
import { materialOf } from "@/domain/design";
import type { PaymentEvent, PaymentProvider } from "./provider";

/** This project must never take real money, so live keys are treated as no key. */
export function isTestKey(key: string): boolean {
  return /^(sk|rk)_test_/.test(key);
}

export function createStripe(secretKey: string): Stripe {
  return new Stripe(secretKey, { timeout: 10_000, maxNetworkRetries: 2 });
}

export function stripePayments(stripe: Pick<Stripe, "checkout">): PaymentProvider {
  return {
    id: "stripe",
    async startPayment(order, siteUrl) {
      // Stripe returns the first session again for a repeated key, even when two requests race.
      const session = await stripe.checkout.sessions.create(sessionParams(order, siteUrl), { idempotencyKey: `order-${order.id}` });
      if (!session.url) throw new Error(`Stripe session ${session.id} has no URL`);
      return { ref: session.id, url: session.url };
    },
    async checkPayment(ref) {
      return eventFromSession(await stripe.checkout.sessions.retrieve(ref), `check:${ref}`);
    },
  };
}

export function sessionParams(order: Order, siteUrl: string): Stripe.Checkout.SessionCreateParams {
  return {
    mode: "payment",
    client_reference_id: order.id,
    metadata: { orderId: order.id },
    line_items: order.lines.map((line) => ({
      quantity: line.quantity,
      price_data: {
        currency: order.currency,
        unit_amount: line.unitCents,
        product_data: { name: "Made-to-measure shelving", description: describeDesign(line.design), metadata: { design: line.design } },
      },
    })),
    success_url: `${siteUrl}/orders/${order.id}`,
    cancel_url: `${siteUrl}/cart`,
  };
}

function describeDesign(code: string): string {
  const decoded = decodeDesign(code);
  if (!decoded.ok) return code;
  const { design } = decoded;
  return `${design.width} x ${design.height} x ${design.depth} mm, ${materialOf(design).name}, ${FINISHES[design.finish].name}`;
}

/** Checks the signature, then picks out the messages that decide an order. */
export function readStripeWebhook(options: { stripe: Stripe; body: string; signature: string; secret: string }): PaymentEvent | null {
  const event = options.stripe.webhooks.constructEvent(options.body, options.signature, options.secret);
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.expired":
      return eventFromSession(event.data.object, event.id);
    case "checkout.session.async_payment_failed":
      return toEvent(event.data.object, event.id, "cancelled");
    default:
      return null;
  }
}

function eventFromSession(session: Stripe.Checkout.Session, eventId: string): PaymentEvent | null {
  // A bank transfer "completes" before the money arrives, so completion alone is not payment.
  if (session.payment_status === "paid") return toEvent(session, eventId, "paid");
  if (session.status === "expired") return toEvent(session, eventId, "cancelled");
  return null;
}

function toEvent(session: Stripe.Checkout.Session, id: string, outcome: PaymentEvent["outcome"]): PaymentEvent | null {
  const orderId = session.metadata?.orderId;
  if (!orderId) return null;
  return { id, orderId, outcome, amountCents: session.amount_total ?? 0, currency: session.currency ?? "" };
}
