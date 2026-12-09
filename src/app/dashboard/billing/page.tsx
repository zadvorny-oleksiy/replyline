import { Check } from "lucide-react";
import type { Metadata } from "next";

import { Button } from "@/components/ui/button";
import { formatDateTime, formatNumber } from "@/lib/format";
import { isPlanId, PLANS } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { isBillingConfigured } from "@/server/billing/stripe";
import { getMyAssistant, getUsage } from "@/server/dashboard";
import { createClient } from "@/server/supabase";

import { openPortal, startCheckout } from "./actions";

export const metadata: Metadata = { title: "Billing" };

const ERRORS: Record<string, string> = {
  "not-configured": "Payments are not set up in this environment yet (no Stripe key).",
  checkout: "Could not start the checkout. Try again in a moment.",
  portal: "Could not open the billing portal. Try again in a moment.",
};

export default async function BillingPage({ searchParams }: PageProps<"/dashboard/billing">) {
  const { checkout, error } = await searchParams;
  const assistant = await getMyAssistant();
  const supabase = await createClient();
  const [{ data: billing }, usage] = await Promise.all([
    supabase
      .from("billing")
      .select(
        "plan, subscription_status, cancel_at_period_end, current_period_end, stripe_customer_id",
      )
      .single(),
    getUsage(),
  ]);
  const plan = PLANS[isPlanId(billing?.plan) ? billing.plan : "free"];
  const configured = isBillingConfigured();

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Billing</h1>
        <p className="text-sm text-muted-foreground">
          Your plan and usage. Payments are handled by Stripe.
        </p>
      </div>

      {checkout === "success" ? (
        <p
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900"
        >
          Payment received. Your plan switches to Pro as soon as Stripe confirms it, usually within
          a few seconds. Refresh the page if it still says Free.
        </p>
      ) : null}
      {checkout === "cancelled" ? (
        <p role="status" className="rounded-xl border p-3 text-sm text-muted-foreground">
          Checkout cancelled. Nothing was charged.
        </p>
      ) : null}
      {typeof error === "string" && ERRORS[error] ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {ERRORS[error]}
        </p>
      ) : null}

      <section className="grid gap-4 rounded-xl border p-4 sm:grid-cols-3">
        <div>
          <p className="text-sm text-muted-foreground">Current plan</p>
          <p className="mt-1 text-2xl font-semibold">{plan.name}</p>
          {billing?.plan === "pro" && billing.current_period_end ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {billing.cancel_at_period_end ? "Ends" : "Renews"}{" "}
              {formatDateTime(billing.current_period_end)}
              {billing.subscription_status === "past_due" ? " · payment overdue" : ""}
            </p>
          ) : null}
        </div>
        <div>
          <p className="text-sm text-muted-foreground">AI answers this month</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {formatNumber(usage.answers)} / {formatNumber(assistant.monthly_message_limit)}
          </p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Documents</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {formatNumber(usage.documents)} / {formatNumber(plan.documents)}
          </p>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {Object.values(PLANS).map((p) => {
          const current = p.id === plan.id;
          return (
            <section
              key={p.id}
              aria-label={`${p.name} plan`}
              className={cn(
                "grid content-between gap-4 rounded-xl border p-5",
                p.id === "pro" && "border-primary/50",
              )}
            >
              <div>
                <div className="flex items-baseline justify-between">
                  <h2 className="text-lg font-semibold">{p.name}</h2>
                  <p>
                    <span className="text-2xl font-semibold">${p.priceUsd}</span>
                    <span className="text-sm text-muted-foreground"> / month</span>
                  </p>
                </div>
                <ul className="mt-4 grid gap-2 text-sm">
                  {[
                    `${formatNumber(p.answers)} AI answers a month`,
                    `Up to ${p.documents} documents`,
                    "Website widget, leads, conversation history",
                    ...(p.id === "pro" ? ["Priority support"] : []),
                  ].map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <Check className="size-4 shrink-0 text-primary" aria-hidden /> {feature}
                    </li>
                  ))}
                </ul>
              </div>
              {p.id === "pro" && !current ? (
                <form action={startCheckout}>
                  <Button type="submit" size="lg" className="w-full" disabled={!configured}>
                    Upgrade to Pro
                  </Button>
                  {!configured ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Stripe is not configured here.
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Test mode: use card 4242 4242 4242 4242, any future date, any CVC.
                    </p>
                  )}
                </form>
              ) : current && p.id === "pro" && billing?.stripe_customer_id ? (
                <form action={openPortal}>
                  <Button type="submit" size="lg" variant="outline" className="w-full">
                    Manage subscription
                  </Button>
                </form>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {current ? "Your current plan" : ""}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
