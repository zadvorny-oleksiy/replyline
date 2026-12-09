import { expect, test } from "@playwright/test";

const DEMO_ID = "7b0e6a1c-3f2d-4c8e-9a51-2d6f0c4b8e10";

test("the embed script adds a working chat to a website", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Open chat" }).click();
  const chat = page.frameLocator('iframe[title="Chat"]');
  await expect(chat.getByText("Lumen Coffee Roasters", { exact: true })).toBeVisible();
  await chat.getByLabel("Your question").fill("When do you roast?");
  await chat.getByLabel("Your question").press("Enter");
  await expect(chat.getByText(/every Tuesday/).first()).toBeVisible();
  await chat.getByRole("button", { name: "Close chat" }).click();
  await expect(page.getByRole("button", { name: "Open chat" })).toBeVisible();
});

test.describe("widget API validation", () => {
  test("rejects unknown assistants and bad input", async ({ request }) => {
    const unknown = await request.post("/api/widget/00000000-0000-4000-8000-000000000000/chat", {
      data: { visitorId: "visitor12345", message: "hi" },
    });
    expect(unknown.status()).toBe(404);

    const notUuid = await request.post("/api/widget/not-a-uuid/chat", {
      data: { visitorId: "visitor12345", message: "hi" },
    });
    expect(notUuid.status()).toBe(404);

    const empty = await request.post(`/api/widget/${DEMO_ID}/chat`, {
      data: { visitorId: "visitor12345", message: "   " },
    });
    expect(empty.status()).toBe(400);

    const tooLong = await request.post(`/api/widget/${DEMO_ID}/chat`, {
      data: { visitorId: "visitor12345", message: "x".repeat(1001) },
    });
    expect(tooLong.status()).toBe(400);

    const badLead = await request.post(`/api/widget/${DEMO_ID}/lead`, {
      data: { visitorId: "visitor12345", name: "A", contact: "not a contact" },
    });
    expect(badLead.status()).toBe(400);
  });

  test("a visitor cannot write into someone else's conversation", async ({ request }) => {
    const first = await request.post(`/api/widget/${DEMO_ID}/chat`, {
      data: { visitorId: "owner-visitor-1", message: "Opening hours?" },
    });
    const meta = JSON.parse((await first.text()).split("\n")[0]!) as { conversationId: string };

    const intruder = await request.post(`/api/widget/${DEMO_ID}/chat`, {
      data: { visitorId: "intruder-visitor", conversationId: meta.conversationId, message: "hi" },
    });
    const intruderMeta = JSON.parse((await intruder.text()).split("\n")[0]!) as {
      conversationId: string;
    };
    expect(intruderMeta.conversationId).not.toBe(meta.conversationId);
  });
});
