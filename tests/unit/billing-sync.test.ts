import { describe, expect, it } from "vitest";

import { planForStatus, toSubscriptionUpdate, type SubscriptionLike } from "@/lib/billing-sync";

const base: SubscriptionLike = {
  id: "sub_123",
  status: "active",
  customer: "cus_123",
  cancel_at_period_end: false,
  metadata: { assistant_id: "7b0e6a1c-3f2d-4c8e-9a51-2d6f0c4b8e10" },
  items: { data: [{ current_period_end: 1_800_000_000 }] },
};

describe("toSubscriptionUpdate", () => {
  it("maps the fields stored in billing", () => {
    expect(toSubscriptionUpdate(base)).toEqual({
      assistantId: "7b0e6a1c-3f2d-4c8e-9a51-2d6f0c4b8e10",
      customerId: "cus_123",
      subscriptionId: "sub_123",
      status: "active",
      cancelAtPeriodEnd: false,
      currentPeriodEnd: new Date(1_800_000_000_000).toISOString(),
    });
  });

  it("accepts an expanded customer object", () => {
    expect(toSubscriptionUpdate({ ...base, customer: { id: "cus_9" } })?.customerId).toBe("cus_9");
  });

  it("uses the latest period end across items", () => {
    const sub = {
      ...base,
      items: { data: [{ current_period_end: 100 }, { current_period_end: 300 }] },
    };
    expect(toSubscriptionUpdate(sub)?.currentPeriodEnd).toBe(new Date(300_000).toISOString());
  });

  it("ignores subscriptions without a valid assistant id (not created by this app)", () => {
    expect(toSubscriptionUpdate({ ...base, metadata: {} })).toBeNull();
    expect(toSubscriptionUpdate({ ...base, metadata: null })).toBeNull();
    expect(
      toSubscriptionUpdate({ ...base, metadata: { assistant_id: "x'; drop table" } }),
    ).toBeNull();
  });

  it("returns a null period end when there are no items", () => {
    expect(toSubscriptionUpdate({ ...base, items: { data: [] } })?.currentPeriodEnd).toBeNull();
  });
});

describe("planForStatus", () => {
  it.each([
    ["active", "pro"],
    ["trialing", "pro"],
    ["past_due", "pro"],
    ["canceled", "free"],
    ["unpaid", "free"],
    ["incomplete", "free"],
    ["incomplete_expired", "free"],
    ["paused", "free"],
  ])("%s → %s", (status, plan) => {
    expect(planForStatus(status)).toBe(plan);
  });
});
