/** Plans shown in the UI. Limits are enforced in the database (plan_*_limit functions). */
export const PLANS = {
  free: { id: "free", name: "Free", priceUsd: 0, answers: 100, documents: 5 },
  pro: { id: "pro", name: "Pro", priceUsd: 19, answers: 2000, documents: 100 },
} as const;

export type PlanId = keyof typeof PLANS;

/** Stripe price lookup key of the Pro plan (created on first checkout if missing). */
export const PRO_PRICE_LOOKUP_KEY = "replyline_pro_monthly";

export function isPlanId(value: unknown): value is PlanId {
  return value === "free" || value === "pro";
}
