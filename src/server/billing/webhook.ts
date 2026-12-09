import "server-only";

import type Stripe from "stripe";

import { toSubscriptionUpdate } from "@/lib/billing-sync";
import { createAdminClient } from "@/server/supabase-admin";

/**
 * Applies one verified Stripe event. Idempotent: processed event ids are recorded, and
 * subscription state is applied only if it is newer than what is stored (see
 * public.apply_subscription), so retries and out-of-order deliveries are safe.
 * Returns a short description for logs/tests.
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<string> {
  const admin = createAdminClient();

  const { data: seen } = await admin
    .from("stripe_events")
    .select("id")
    .eq("id", event.id)
    .maybeSingle();
  if (seen) return "duplicate";

  let result = "ignored";
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const assistantId = session.client_reference_id;
      const customerId =
        typeof session.customer === "string" ? session.customer : session.customer?.id;
      if (session.mode === "subscription" && assistantId && customerId) {
        const { error } = await admin
          .from("billing")
          .update({ stripe_customer_id: customerId, updated_at: new Date().toISOString() })
          .eq("assistant_id", assistantId)
          .is("stripe_customer_id", null);
        if (error) throw new Error(`billing update failed: ${error.message}`);
        result = "customer linked";
      }
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed": {
      const update = toSubscriptionUpdate(event.data.object);
      if (!update) break;
      const { data: plan, error } = await admin.rpc("apply_subscription", {
        p_assistant_id: update.assistantId,
        p_customer_id: update.customerId,
        p_subscription_id: update.subscriptionId,
        p_status: update.status,
        p_cancel_at_period_end: update.cancelAtPeriodEnd,
        // Nullable in SQL; the generated types mark every function argument as required.
        p_current_period_end: update.currentPeriodEnd as string,
        p_event_at: new Date(event.created * 1000).toISOString(),
      });
      if (error) throw new Error(`apply_subscription failed: ${error.message}`);
      result = plan ? `plan ${plan}` : "stale";
      break;
    }
  }

  // Recorded after success, so a failed attempt is retried by Stripe. Applying twice is harmless.
  await admin
    .from("stripe_events")
    .upsert({ id: event.id, type: event.type }, { ignoreDuplicates: true });
  return result;
}
