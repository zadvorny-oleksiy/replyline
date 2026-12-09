import { expect, test } from "@playwright/test";

test("the landing page live demo answers a suggested question", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: /Your customers ask at 23:47/ }),
  ).toBeVisible();

  const demo = page.frameLocator('iframe[title="Live demo: chat with Lumen Coffee Roasters"]');
  await expect(demo.getByLabel("Your question")).toBeVisible();

  await page.getByRole("button", { name: "Is oat milk extra?" }).click();
  await expect(demo.getByText("Is oat milk extra?").first()).toBeVisible();
  await expect(
    demo.getByText(/Here is what I found in "Coffee and café menu"/).first(),
  ).toBeVisible();
});

test("the landing page links lead to sign-up, the demo shop and pricing", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Create your assistant, free" }).first(),
  ).toHaveAttribute("href", "/signup");
  await expect(page.getByRole("link", { name: "See it on a shop website" })).toHaveAttribute(
    "href",
    "/demo",
  );
  await expect(page.getByRole("heading", { name: "Pricing" })).toBeVisible();
  await expect(page.getByText("$19")).toBeVisible();
});
