import { expect, test, type Page } from "@playwright/test";

import { makePdf } from "./pdf";

/**
 * The whole owner journey: sign up → add knowledge (text + PDF) → ask in the preview →
 * an unknown question turns into a lead → it shows up in the dashboard.
 */
async function signUp(page: Page) {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.example`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("e2e-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard\/knowledge$/);
  return email;
}

test("owner builds an assistant and receives a lead", async ({ page }) => {
  await signUp(page);

  // Paste text.
  await page.getByRole("tab", { name: "Paste text" }).click();
  await page.getByLabel("Title").fill("Opening hours");
  await page
    .getByLabel("Text", { exact: true })
    .fill("Our bakery is open Monday to Saturday from 7:00 to 19:00. On Sunday we are closed.");
  await page.getByRole("button", { name: "Add text" }).click();
  await expect(page.getByRole("status")).toContainText("Added “Opening hours”");

  // Upload a PDF.
  await page.getByRole("tab", { name: "Upload a file" }).click();
  await page.getByLabel("File", { exact: true }).setInputFiles({
    name: "Cake orders.pdf",
    mimeType: "application/pdf",
    buffer: makePdf([
      "Custom cakes must be ordered at least 3 days in advance.",
      "A birthday cake for 10 people costs 45 dollars.",
    ]),
  });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByRole("status")).toContainText("Added “Cake orders”");
  await expect(page.getByText("Documents (2)")).toBeVisible();

  // A wrong file type is rejected with a clear message.
  await page.getByLabel("File", { exact: true }).setInputFiles({
    name: "notes.docx",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("not supported"),
  });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByText("Upload a PDF, TXT or Markdown file.")).toBeVisible();

  // Rename the business.
  await page.getByRole("link", { name: "Widget & settings" }).click();
  await page.getByLabel("Business name").fill("Crumb Bakery");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

  // Ask in the live preview.
  const chat = page.frameLocator('iframe[title="Chat preview"]');
  await expect(chat.getByText("Crumb Bakery", { exact: true })).toBeVisible();
  await chat.getByLabel("Your question").fill("How much is a birthday cake?");
  await chat.getByRole("button", { name: "Send message" }).click();
  await expect(chat.getByText("45 dollars")).toBeVisible();
  await expect(chat.getByText("Source: Cake orders")).toBeVisible();

  // Unknown question → the contact form opens by itself.
  await chat.getByLabel("Your question").fill("Do you deliver to the airport?");
  await chat.getByRole("button", { name: "Send message" }).click();
  await expect(chat.getByRole("form", { name: "Leave your contact" })).toBeVisible();
  await chat.getByLabel("Name").fill("Olena");
  await chat.getByLabel("Email or phone").fill("olena@test.example");
  await chat.getByLabel("Message (optional)").fill("Need 3 cakes on Friday");
  await chat.getByRole("button", { name: "Send contact" }).click();
  await expect(chat.getByText("The team will contact you soon")).toBeVisible();

  // The owner sees the lead, the conversation and the gap.
  await page.getByRole("link", { name: "Leads" }).click();
  await expect(page.getByRole("cell", { name: "olena@test.example" })).toBeVisible();
  await page.getByRole("link", { name: "Overview" }).click();
  await expect(page.getByText("“Do you deliver to the airport?”")).toBeVisible();
  await page.getByRole("link", { name: "Conversations" }).click();
  await page.getByRole("link", { name: /How much is a birthday cake/ }).click();
  await expect(page.getByText("Not in your knowledge base")).toBeVisible();
});

test("dashboard requires sign-in", async ({ page }) => {
  await page.goto("/dashboard/leads");
  await expect(page).toHaveURL(/\/login$/);
});
