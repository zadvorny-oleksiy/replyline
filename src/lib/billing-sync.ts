/**
 * Maps a Stripe subscription object to the fields stored in `billing`. Pure, unit-tested.
 * Kept free of the Stripe SDK's runtime so it can be tested without network or keys.
 */
export type SubscriptionLike = {
  id: string;
  status: string;
  customer: string | { id: string };
  cancel_at_period_end: boolean;
  metadata: Record<string, string> | null;
  items: { data: { current_period_end: number }[] };
};

export type SubscriptionUpdate = {
  assistantId: string;
  customerId: string;
  subscriptionId: string;
  status: string;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Returns null when the subscription was not created by Replyline (no valid assistant id). */
export function toSubscriptionUpdate(sub: SubscriptionLike): SubscriptionUpdate | null {
  const assistantId = sub.metadata?.assistant_id;
  if (!assistantId || !UUID.test(assistantId)) return null;
  const ends = sub.items.data.map((item) => item.current_period_end).filter(Number.isFinite);
  return {
    assistantId,
    customerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    subscriptionId: sub.id,
    status: sub.status,
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    currentPeriodEnd: ends.length ? new Date(Math.max(...ends) * 1000).toISOString() : null,
  };
}

/** Which plan a subscription status grants (mirrors public.apply_subscription). */
export function planForStatus(status: string): "pro" | "free" {
  return status === "active" || status === "trialing" || status === "past_due" ? "pro" : "free";
}
