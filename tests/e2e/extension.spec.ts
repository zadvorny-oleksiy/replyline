import { createHash, generateKeyPairSync } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium, expect, test, type BrowserContext } from "@playwright/test";

import { signUp } from "./helpers";

/**
 * The Chrome extension, loaded for real: connect it with a key from the dashboard, save a page,
 * save it again (update, no duplicate), and lose access when the key is revoked.
 */

const FIXTURE_PATH = "/e2e/opening-hours";

// A shop page with the usual noise around the content.
const FIXTURE_HTML = `<!doctype html>
<html lang="en">
<head><title>Opening hours | Crumb Bakery</title></head>
<body>
  <header><nav><a href="/">Home</a> <a href="/menu">Menu link</a></nav></header>
  <main>
    <h1>Opening hours</h1>
    <p>We bake every morning from 6:30, so the first croissants are out before the shop opens.
       The shop is open Tuesday to Sunday, from 7:00 to 18:00.</p>
    <ul><li>Monday: closed</li><li>Public holidays: 8:00 to 14:00</li></ul>
    <h2>Questions</h2>
    <button aria-expanded="false" aria-controls="faq-1">Can I order a cake for tomorrow?</button>
    <div id="faq-1" hidden>Cake orders need 48 hours' notice.</div>
    <button>Add to cart</button>
    <div style="display:none">Internal note: do not index this</div>
    <script>window.scriptText = "script text";</script>
  </main>
  <footer>Crumb Bakery footer text</footer>
</body>
</html>`;

/** Chrome derives an unpacked extension's id from the "key" in its manifest. */
function extensionIdFromKey(publicKeyDer: Buffer) {
  const hex = createHash("sha256").update(publicKeyDer).digest("hex").slice(0, 32);
  return [...hex].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join("");
}

/**
 * A copy of the extension for the test, with two additions to the manifest: a key (so the id is
 * known in advance) and host access to the test server. The real popup reads the tab it was
 * clicked on (activeTab); here it is opened as a page for a given tab instead.
 */
function prepareExtension(origin: string) {
  const dir = mkdtempSync(join(tmpdir(), "replyline-extension-"));
  cpSync("extension", dir, { recursive: true });
  const { publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const der = publicKey.export({ type: "spki", format: "der" });
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
  manifest.key = der.toString("base64");
  manifest.host_permissions = [`${origin}/*`];
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest));
  return { dir, id: extensionIdFromKey(der) };
}

test("the Chrome extension saves a web page to the knowledge base", async ({
  page,
  request,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;

  // The owner creates a key in the dashboard.
  await signUp(page);
  await page.getByRole("link", { name: "Chrome extension", exact: true }).click();
  await expect(page.getByRole("link", { name: /Download for Chrome/ })).toHaveAttribute(
    "href",
    "/downloads/replyline-extension.zip",
  );
  await page.getByLabel("Key name").fill("Test browser");
  await page.getByRole("button", { name: "Create key" }).click();
  const apiKey = (await page.getByTestId("new-api-key").textContent())!.trim();
  expect(apiKey).toMatch(/^rlk_[0-9a-f]{48}$/);
  await expect(page.getByText("Keys (1)")).toBeVisible();

  // The API is open to the extension (CORS) but only with a valid key.
  const preflight = await request.fetch("/api/extension/documents", { method: "OPTIONS" });
  expect(preflight.status()).toBe(204);
  expect(preflight.headers()["access-control-allow-headers"]).toContain("Authorization");
  const anonymous = await request.get("/api/extension/status");
  expect(anonymous.status()).toBe(401);
  expect(anonymous.headers()["access-control-allow-origin"]).toBe("*");
  const badPage = await request.post("/api/extension/documents", {
    headers: { Authorization: `Bearer ${apiKey}` },
    data: { title: "x", url: "javascript:alert(1)", text: "y".repeat(40) },
  });
  expect(badPage.status()).toBe(400);

  // Chrome with the extension.
  const extension = prepareExtension(origin);
  let browser: BrowserContext | undefined;
  try {
    browser = await chromium.launchPersistentContext("", {
      channel: "chromium",
      args: [`--disable-extensions-except=${extension.dir}`, `--load-extension=${extension.dir}`],
    });
    await browser.route(`${origin}${FIXTURE_PATH}`, (route) =>
      route.fulfill({ contentType: "text/html", body: FIXTURE_HTML }),
    );
    const shop = await browser.newPage();
    await shop.goto(`${origin}${FIXTURE_PATH}`);

    // Before connecting, the popup sends the owner to the settings.
    const base = `chrome-extension://${extension.id}`;
    const settings = await browser.newPage();
    await settings.goto(`${base}/popup.html`);
    await expect(
      settings.getByText("Connect the extension to your Replyline account"),
    ).toBeVisible();

    // Connect.
    await settings.goto(`${base}/options.html`);
    await settings.getByLabel("Replyline address").fill(origin);
    await settings.getByLabel("Extension key").fill("rlk_not-a-key");
    await settings.getByRole("button", { name: "Connect" }).click();
    await expect(settings.getByRole("alert")).toContainText("It starts with rlk_");
    await settings.getByLabel("Extension key").fill(apiKey);
    await settings.getByRole("button", { name: "Connect" }).click();
    await expect(settings.getByRole("status")).toContainText("Connected to My business");

    const tabId = await settings.evaluate(async (url) => {
      // Runs inside the extension page, where the `chrome` API exists.
      const { chrome } = globalThis as unknown as {
        chrome: { tabs: { query(q: { url: string }): Promise<{ id?: number }[]> } };
      };
      return (await chrome.tabs.query({ url }))[0]?.id;
    }, `${origin}${FIXTURE_PATH}`);
    expect(tabId).toBeTruthy();

    // Save the page.
    const popup = await browser.newPage();
    await popup.goto(`${base}/popup.html?tab=${tabId}`);
    await expect(popup.getByText(/Adding to My business · 0 of 5 documents/)).toBeVisible();
    await expect(popup.getByLabel("Title")).toHaveValue("Opening hours | Crumb Bakery");
    await popup.getByText("Preview the text").click();
    const preview = popup.locator("#preview");
    await expect(preview).toContainText("Tuesday to Sunday");
    await expect(preview).toContainText("- Monday: closed");
    await expect(preview).toContainText("Can I order a cake for tomorrow?");
    await expect(preview).toContainText("48 hours' notice");
    for (const noise of ["Menu link", "footer text", "Add to cart", "Internal note", "script"]) {
      await expect(preview).not.toContainText(noise);
    }
    await popup.getByLabel("Title").fill("Opening hours");
    await popup.getByRole("button", { name: "Add to knowledge base" }).click();
    await expect(popup.getByRole("status")).toHaveText("Added to the knowledge base");

    // Saving it again updates the same document.
    await popup.reload();
    await expect(popup.getByText("This page is already in your knowledge base")).toBeVisible();
    await popup.getByRole("button", { name: "Update in knowledge base" }).click();
    await expect(popup.getByRole("status")).toHaveText("Updated in the knowledge base");

    // The owner sees one web page, and the assistant answers from it.
    await page.getByRole("link", { name: "Knowledge", exact: true }).click();
    await expect(page.getByText("Documents (1)")).toBeVisible();
    await expect(page.getByText(/^Web page ·/)).toBeVisible();
    await expect(
      page.getByRole("link", { name: `${new URL(origin).host}${FIXTURE_PATH}` }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Widget & settings" }).click();
    const chat = page.frameLocator('iframe[title="Chat preview"]');
    await chat.getByLabel("Your question").fill("How much notice for a cake order?");
    await chat.getByRole("button", { name: "Send message" }).click();
    await expect(chat.getByText(/48 hours' notice/).first()).toBeVisible();
    await expect(chat.getByText("Source: Opening hours")).toBeVisible();

    // Revoking the key cuts the extension off.
    await page.getByRole("link", { name: "Chrome extension", exact: true }).click();
    await page.getByRole("button", { name: "Revoke Test browser" }).click();
    await expect(page.getByText("Keys (0)")).toBeVisible();
    await popup.reload();
    await expect(popup.getByRole("alert")).toContainText("This extension key doesn't work");
  } finally {
    await browser?.close();
    rmSync(extension.dir, { recursive: true, force: true });
  }
});
