import "server-only";

import Stripe from "stripe";

import { PRO_PRICE_LOOKUP_KEY, PLANS } from "@/lib/plans";

export class BillingNotConfiguredError extends Error {
  constructor() {
    super("Billing is not configured (STRIPE_SECRET_KEY is missing).");
  }
}

export function isBillingConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

let client: Stripe | null = null;

/** Stripe client. Created lazily so the build never needs the key. */
export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new BillingNotConfiguredError();
  if (key.startsWith("sk_live_") && process.env.ALLOW_LIVE_STRIPE !== "true") {
    // A portfolio demo must never charge real cards by accident.
    throw new Error("Refusing to use a live Stripe key. Use a test key (sk_test_…).");
  }
  client ??= new Stripe(key);
  return client;
}

let proPriceId: string | null = null;

/**
 * The Pro price, found by lookup key. Created on first use in a fresh Stripe (test) account,
 * so no manual dashboard setup is needed.
 */
export async function getProPriceId() {
  if (proPriceId) return proPriceId;
  const stripe = getStripe();
  const existing = await stripe.prices.list({
    lookup_keys: [PRO_PRICE_LOOKUP_KEY],
    active: true,
    limit: 1,
  });
  if (existing.data[0]) {
    proPriceId = existing.data[0].id;
    return proPriceId;
  }
  const price = await stripe.prices.create({
    currency: "usd",
    unit_amount: PLANS.pro.priceUsd * 100,
    recurring: { interval: "month" },
    lookup_key: PRO_PRICE_LOOKUP_KEY,
    product_data: { name: "Replyline Pro" },
  });
  proPriceId = price.id;
  return proPriceId;
}

let portalConfigurationId: string | null = null;

/**
 * Customer portal settings (cancel, update card, invoices). Created via the API on first use,
 * because a fresh test account has no saved portal configuration.
 */
export async function getPortalConfigurationId() {
  if (portalConfigurationId) return portalConfigurationId;
  const stripe = getStripe();
  const list = await stripe.billingPortal.configurations.list({ active: true, limit: 20 });
  const ours = list.data.find((c) => c.metadata?.app === "replyline");
  if (ours) {
    portalConfigurationId = ours.id;
    return portalConfigurationId;
  }
  const created = await stripe.billingPortal.configurations.create({
    business_profile: { headline: "Replyline: manage your subscription" },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
    },
    metadata: { app: "replyline" },
  });
  portalConfigurationId = created.id;
  return portalConfigurationId;
}
