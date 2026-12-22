import { getApp } from "@/server/app";
import { ApiError } from "@/server/http/errors";
import { readText, route } from "@/server/http/route";
import { applyPayment } from "@/server/orders/service";
import { readStripeWebhook } from "@/server/payments/stripe";

/** Any answer other than 2xx makes Stripe send the message again later. */
export const POST = route("webhooks.stripe", async (request, _context, log) => {
  const app = getApp();
  if (!app.stripe?.webhookSecret) throw new ApiError("service_unavailable", "Stripe webhooks are not set up.");

  const body = await readText(request);
  const signature = request.headers.get("stripe-signature") ?? "";
  const { client: stripe, webhookSecret: secret } = app.stripe;
  const event = verify(() => readStripeWebhook({ stripe, body, signature, secret }));
  if (event) await applyPayment({ db: await app.database(), log }, event);
  return Response.json({ received: true });
});

function verify<T>(read: () => T): T {
  try {
    return read();
  } catch (cause) {
    throw new ApiError("invalid_request", "The webhook signature does not match.", { cause });
  }
}
