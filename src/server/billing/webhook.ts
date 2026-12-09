import "server-only";

import type Stripe from "stripe";

import { planForStatus, toSubscriptionUpdate } from "@/lib/billing-sync";
import { getSiteUrl } from "@/lib/env";
import { enqueueEvent, enqueueOperatorEvent } from "@/server/automations/outbox";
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
      const { data: before } = await admin
        .from("billing")
        .select("plan")
        .eq("assistant_id", update.assistantId)
        .maybeSingle();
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
      if (plan && before && before.plan !== plan) {
        const newPlan = planForStatus(update.status);
        await enqueueEvent(admin, update.assistantId, {
          event: "plan.changed",
          data: { plan: newPlan },
        });
        const { data: assistant } = await admin
          .from("assistants")
          .select("name")
          .eq("id", update.assistantId)
          .single();
        await enqueueOperatorEvent(admin, {
          event: "operator.subscription",
          data: {
            assistantName: assistant?.name ?? update.assistantId,
            plan: newPlan,
            status: update.status,
          },
        });
      }
      break;
    }
    case "invoice.payment_failed": {
      const invoice = event.data.object;
      const customerId =
        typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
      if (!customerId) break;
      const { data: billing } = await admin
        .from("billing")
        .select("assistant_id")
        .eq("stripe_customer_id", customerId)
        .maybeSingle();
      if (billing) {
        await enqueueEvent(admin, billing.assistant_id, {
          event: "payment.failed",
          data: { billingUrl: `${getSiteUrl()}/dashboard/billing` },
        });
        result = "owner notified";
      }
      break;
    }
  }

  // Recorded after success, so a failed attempt is retried by Stripe. Applying twice is harmless.
  await admin
    .from("stripe_events")
    .upsert({ id: event.id, type: event.type }, { ignoreDuplicates: true });
  return result;
}
