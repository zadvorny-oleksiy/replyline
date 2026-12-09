// Takes the README screenshots from a running app with the demo data seeded.
// Usage: npm run seed:demo && npm run dev, then: node scripts/screenshots.mjs [baseUrl]
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000";
const out = "docs/screenshots";
const email = "demo@replyline.example";
const password = process.env.DEMO_PASSWORD ?? "demo-password-123";

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});

// Landing: the hero with the live demo answering a question.
await page.goto(base);
await page.getByRole("button", { name: "Do you ship abroad?" }).click();
const demo = page.frameLocator('iframe[title="Live demo: chat with Lumen Coffee Roasters"]');
await demo
  .getByText(/Source|Sources/)
  .first()
  .waitFor({ timeout: 60_000 })
  .catch(() => {});
await page.waitForTimeout(1000);
await page.screenshot({ path: `${out}/landing.png` });

// Dashboard (signed in as the demo owner).
await page.goto(`${base}/login`);
await page.getByLabel("Email").fill(email);
await page.getByLabel("Password").fill(password);
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForURL(/\/dashboard/);
for (const [path, name] of [
  ["/dashboard", "overview"],
  ["/dashboard/knowledge", "knowledge"],
  ["/dashboard/integrations", "integrations"],
  ["/dashboard/extension", "extension"],
]) {
  await page.goto(base + path);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${out}/${name}.png` });
}

// The widget on the demo shop page.
await page.goto(`${base}/demo`);
await page.getByRole("button", { name: "Open chat" }).click();
const chat = page.frameLocator('iframe[title="Chat"]');
await chat.getByLabel("Your question").fill("When do you roast?");
await chat.getByLabel("Your question").press("Enter");
await chat
  .getByText(/Source|Sources/)
  .first()
  .waitFor({ timeout: 60_000 })
  .catch(() => {});
await page.waitForTimeout(1000);
await page.screenshot({ path: `${out}/widget.png` });

await browser.close();
console.log(`Screenshots saved to ${out}/`);
