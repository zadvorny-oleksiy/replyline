"use server";

import { redirect } from "next/navigation";

import { getSiteUrl } from "@/lib/env";
import {
  BillingNotConfiguredError,
  getPortalConfigurationId,
  getProPriceId,
  getStripe,
} from "@/server/billing/stripe";
import { getMyAssistant } from "@/server/dashboard";
import { createAdminClient } from "@/server/supabase-admin";

/**
 * Starts Stripe Checkout for the Pro plan. The plan itself changes only when the verified
 * webhook arrives, never because the browser came back to the success URL.
 */
export async function startCheckout() {
  const assistant = await getMyAssistant();
  const admin = createAdminClient();
  const { data: billing } = await admin
    .from("billing")
    .select("plan, stripe_customer_id")
    .eq("assistant_id", assistant.id)
    .single();
  if (billing?.plan === "pro") redirect("/dashboard/billing");

  let url: string | null;
  try {
    const stripe = getStripe();
    let customerId = billing?.stripe_customer_id ?? null;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: assistant.email || undefined,
        name: assistant.name,
        metadata: { assistant_id: assistant.id },
      });
      customerId = customer.id;
      // Service role: owners cannot write billing rows (RLS); this links their own customer.
      await admin
        .from("billing")
        .update({ stripe_customer_id: customerId })
        .eq("assistant_id", assistant.id);
    }
    const site = getSiteUrl();
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: assistant.id,
      line_items: [{ price: await getProPriceId(), quantity: 1 }],
      subscription_data: { metadata: { assistant_id: assistant.id } },
      allow_promotion_codes: true,
      success_url: `${site}/dashboard/billing?checkout=success`,
      cancel_url: `${site}/dashboard/billing?checkout=cancelled`,
    });
    url = session.url;
  } catch (error) {
    if (error instanceof BillingNotConfiguredError)
      redirect("/dashboard/billing?error=not-configured");
    console.error("[billing] checkout failed", error);
    redirect("/dashboard/billing?error=checkout");
  }
  if (!url) redirect("/dashboard/billing?error=checkout");
  redirect(url);
}

/** Opens the Stripe customer portal (cancel, change card, invoices). */
export async function openPortal() {
  const assistant = await getMyAssistant();
  const admin = createAdminClient();
  const { data: billing } = await admin
    .from("billing")
    .select("stripe_customer_id")
    .eq("assistant_id", assistant.id)
    .single();
  if (!billing?.stripe_customer_id) redirect("/dashboard/billing");

  let url: string;
  try {
    const session = await getStripe().billingPortal.sessions.create({
      customer: billing.stripe_customer_id,
      configuration: await getPortalConfigurationId(),
      return_url: `${getSiteUrl()}/dashboard/billing`,
    });
    url = session.url;
  } catch (error) {
    if (error instanceof BillingNotConfiguredError)
      redirect("/dashboard/billing?error=not-configured");
    console.error("[billing] portal failed", error);
    redirect("/dashboard/billing?error=portal");
  }
  redirect(url);
}
