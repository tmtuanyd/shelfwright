import "server-only";
import type Stripe from "stripe";
import { connectPostgres, openTemporaryDatabase, type Database } from "./db/client";
import { readEnv } from "./env";
import { createLogger } from "./http/log";
import { demoPayments, type PaymentProvider } from "./payments/provider";
import { createStripe, isTestKey, stripePayments } from "./payments/stripe";

type StripeSetup = { client: Stripe; webhookSecret: string | null };

export type App = {
  database: () => Promise<Database>;
  payments: PaymentProvider;
  stripe: StripeSetup | null;
  storage: "postgres" | "temporary";
  siteUrl: string | null;
};

/** Chooses the real or the demo version of each outside service, once per server process. */
function createApp(): App {
  const env = readEnv();
  const log = createLogger({});
  const stripe = setUpStripe(env.STRIPE_SECRET_KEY, env.STRIPE_WEBHOOK_SECRET ?? null);
  const storage = env.DATABASE_URL ? "postgres" : "temporary";
  log.info("app_started", { payments: stripe ? "stripe" : "demo", storage });

  const open = () => (env.DATABASE_URL ? connectPostgres(env.DATABASE_URL) : openTemporaryDatabase());
  let database: Promise<Database> | null = null;
  return {
    database: () => {
      // A failed attempt is forgotten, so the next request tries again.
      database ??= open().catch((error: unknown) => {
        database = null;
        throw error;
      });
      return database;
    },
    payments: stripe ? stripePayments(stripe.client) : demoPayments,
    stripe,
    storage,
    siteUrl: env.SITE_URL ?? null,
  };
}

function setUpStripe(secretKey: string | undefined, webhookSecret: string | null): StripeSetup | null {
  if (!secretKey) return null;
  if (!isTestKey(secretKey)) {
    createLogger({}).error("stripe_disabled", "STRIPE_SECRET_KEY is not a test key. Using demo payments.");
    return null;
  }
  return { client: createStripe(secretKey), webhookSecret };
}

// Next.js can load this module once per route, and all of them must share one database.
const shared = globalThis as typeof globalThis & { shelfwright?: App };

export function getApp(): App {
  shared.shelfwright ??= createApp();
  return shared.shelfwright;
}
