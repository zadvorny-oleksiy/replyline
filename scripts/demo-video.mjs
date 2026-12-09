/**
 * Records the ~1-minute portfolio demo video against a running site: the landing page's live demo,
 * the widget on the demo shop (answer + a question it can't answer → lead), and the owner's
 * dashboard.
 *
 *   DEMO_PASSWORD=… node scripts/demo-video.mjs [site-url]     # default: the live demo
 *
 * Writes docs/demo.mp4 (or docs/demo.webm if ffmpeg is not installed). The lead it leaves uses an
 * example.com address.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";

import { chromium } from "@playwright/test";

const site = (process.argv[2] ?? "https://replyline-six.vercel.app").replace(/\/$/, "");
const password = process.env.DEMO_PASSWORD ?? "demo-password-123";
const outDir = join(import.meta.dirname, "..", "docs");
const tmpDir = join(outDir, ".video-tmp");
const size = { width: 1280, height: 800 };

mkdirSync(tmpDir, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: size,
  locale: "en-GB",
  recordVideo: { dir: tmpDir, size },
});
const page = await context.newPage();

/** A caption bar at the bottom of the screen (re-added after every navigation). */
let currentCaption = "";
async function showCaption() {
  await page
    .evaluate((text) => {
      let bar = document.getElementById("demo-caption");
      if (!bar) {
        bar = document.createElement("div");
        bar.id = "demo-caption";
        Object.assign(bar.style, {
          position: "fixed",
          left: "50%",
          transform: "translateX(-50%)",
          bottom: "20px",
          zIndex: "2147483647",
          maxWidth: "860px",
          padding: "10px 18px",
          borderRadius: "12px",
          background: "rgba(27,31,59,0.92)",
          color: "#fff",
          font: "600 17px/1.35 system-ui, sans-serif",
          textAlign: "center",
          pointerEvents: "none",
        });
        document.body.appendChild(bar);
      }
      bar.textContent = text;
    }, currentCaption)
    .catch(() => {});
}
page.on("load", () => showCaption());
async function caption(text) {
  currentCaption = text;
  await showCaption();
}
const pause = (ms) => page.waitForTimeout(ms);
/** Navigates with the next caption already set, so the old one never shows on the new page. */
async function go(path, text = currentCaption) {
  currentCaption = text;
  await page.goto(site + path);
  await page.waitForLoadState("networkidle").catch(() => {});
  await showCaption();
}

// 1. Landing: the product, live.
await go("/", "Replyline: an assistant that answers customers from the business's own documents");
await pause(3500);
const demo = page.frameLocator('iframe[title="Live demo: chat with Lumen Coffee Roasters"]');
await caption("Try it right on the landing page: one click sends a question");
await page.getByRole("button", { name: "Is oat milk extra?" }).click();
await demo
  .getByText(/^Source/)
  .first()
  .waitFor({ timeout: 30_000 });
await pause(3500);

// 2. The widget on a shop website.
await go("/demo", "One line of code adds the chat to any website");
await pause(2500);
await page.getByRole("button", { name: "Open chat" }).click();
const chat = page.frameLocator('iframe[title="Chat"]');
await chat.getByLabel("Your question").waitFor();
await chat.getByLabel("Your question").pressSequentially("When do you roast?", { delay: 60 });
await chat.getByLabel("Your question").press("Enter");
await caption("Every answer shows which document it came from");
await chat
  .getByText(/^Source/)
  .first()
  .waitFor({ timeout: 30_000 });
await pause(3500);

// 3. A question it can't answer becomes a lead.
await chat
  .getByLabel("Your question")
  .pressSequentially("Can I rent the space for a wedding?", { delay: 50 });
await chat.getByLabel("Your question").press("Enter");
await caption("Not in the documents? It says so and asks for a contact");
await chat.getByRole("form", { name: "Leave your contact" }).waitFor({ timeout: 30_000 });
await pause(1500);
await chat.getByLabel("Name").pressSequentially("Olena", { delay: 60 });
await chat.getByLabel("Email or phone").pressSequentially("olena@example.com", { delay: 40 });
await chat.getByRole("button", { name: "Send contact" }).click();
await caption("The owner gets the lead in Telegram, a Google Sheet or any webhook");
await chat.getByText("The team will contact you soon").waitFor();
await pause(3000);

// 4. The owner's dashboard.
await go("/login", "The owner's dashboard");
await page.getByLabel("Email").fill("demo@replyline.example");
await page.getByLabel("Password").fill(password);
await page.getByRole("button", { name: "Sign in" }).click();
currentCaption = "Usage, conversations and the questions it couldn't answer";
await page.waitForURL(/\/dashboard/);
await showCaption();
await pause(3000);
await go("/dashboard/leads", "Leads from the chat");
await pause(2500);
await go("/dashboard/knowledge", "Knowledge base: PDF, text or Markdown, searched in Postgres");
await pause(3000);
await go(
  "/dashboard/extension",
  "Chrome extension: add any web page to the knowledge base in one click",
);
await pause(3500);

// 5. Pricing.
await go("/", "Free and Pro plans with Stripe · github.com/zadvorny-oleksiy/replyline");
await page.locator("#pricing").scrollIntoViewIfNeeded();
await showCaption();
await pause(3500);

await context.close();
await browser.close();

const [recorded] = readdirSync(tmpDir).filter((f) => f.endsWith(".webm"));
const webm = join(outDir, "demo.webm");
renameSync(join(tmpDir, recorded), webm);
rmSync(tmpDir, { recursive: true, force: true });
try {
  const mp4 = join(outDir, "demo.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", webm, "-pix_fmt", "yuv420p", mp4]);
  rmSync(webm);
  console.log(`Saved ${mp4}`);
} catch {
  console.log(`ffmpeg failed or is not installed: saved ${webm} instead.`);
}
