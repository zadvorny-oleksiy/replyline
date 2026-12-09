import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import Stripe from "stripe";

/**
 * Billing without a real Stripe account: the test sends webhook events signed with the app's
 * webhook secret, exactly as Stripe would, and checks the plan in the dashboard.
 */
const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";

async function sendEvent(request: APIRequestContext, event: object, signWith = secret) {
  const payload = JSON.stringify(event);
  const header = await Stripe.webhooks.generateTestHeaderStringAsync({ payload, secret: signWith });
  return request.post("/api/stripe/webhook", {
    data: payload,
    headers: { "content-type": "application/json", "stripe-signature": header },
  });
}

function subscriptionEvent(
  id: string,
  type: string,
  status: string,
  assistantId: string,
  created: number,
) {
  return {
    id,
    object: "event",
    type,
    created,
    data: {
      object: {
        id: "sub_e2e_" + assistantId.slice(0, 8),
        object: "subscription",
        status,
        customer: "cus_e2e_" + assistantId.slice(0, 8),
        cancel_at_period_end: false,
        metadata: { assistant_id: assistantId },
        items: { object: "list", data: [{ current_period_end: created + 30 * 86400 }] },
      },
    },
  };
}

async function signUpAndGetAssistantId(page: Page) {
  const email = `e2e-billing-${Date.now()}@test.example`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("e2e-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard\/knowledge$/);
  await page.goto("/dashboard/settings");
  const snippet = await page.locator("pre code").innerText();
  return /data-assistant="([0-9a-f-]{36})"/.exec(snippet)![1]!;
}

test.describe("billing webhooks", () => {
  test.skip(!secret, "STRIPE_WEBHOOK_SECRET is not set");

  test("rejects unsigned and wrongly signed requests", async ({ request }) => {
    const unsigned = await request.post("/api/stripe/webhook", { data: { type: "x" } });
    expect(unsigned.status()).toBe(400);
    const forged = await sendEvent(
      request,
      subscriptionEvent(
        "evt_forged",
        "customer.subscription.created",
        "active",
        crypto.randomUUID(),
        1,
      ),
      "whsec_attacker",
    );
    expect(forged.status()).toBe(400);
  });

  test("subscription events switch the plan; retries and stale events are harmless", async ({
    page,
    request,
  }) => {
    const assistantId = await signUpAndGetAssistantId(page);
    const now = Math.floor(Date.now() / 1000);
    const tag = assistantId.slice(0, 8);

    await page.goto("/dashboard/billing");
    await expect(page.getByText("Free", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("0 / 100")).toBeVisible();

    const created = subscriptionEvent(
      `evt_${tag}_1`,
      "customer.subscription.created",
      "active",
      assistantId,
      now,
    );
    expect(await (await sendEvent(request, created)).json()).toMatchObject({ result: "plan pro" });
    expect(await (await sendEvent(request, created)).json()).toMatchObject({ result: "duplicate" });

    await page.reload();
    await expect(page.getByText("0 / 2,000")).toBeVisible();
    await expect(page.getByText(/^Renews /)).toBeVisible();

    // A cancellation that Stripe created earlier but delivered late changes nothing.
    const stale = subscriptionEvent(
      `evt_${tag}_0`,
      "customer.subscription.deleted",
      "canceled",
      assistantId,
      now - 60,
    );
    expect(await (await sendEvent(request, stale)).json()).toMatchObject({ result: "stale" });

    const deleted = subscriptionEvent(
      `evt_${tag}_2`,
      "customer.subscription.deleted",
      "canceled",
      assistantId,
      now + 60,
    );
    expect(await (await sendEvent(request, deleted)).json()).toMatchObject({ result: "plan free" });
    await page.reload();
    await expect(page.getByText("0 / 100")).toBeVisible();
  });
});
