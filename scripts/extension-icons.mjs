// Renders the extension icons (the Replyline mark: an indigo speech-bubble square with "R").
// Run once after changing the mark: node scripts/extension-icons.mjs
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const size of [16, 32, 48, 128]) {
  const radius = Math.round(size * 0.25);
  const tail = Math.max(1, Math.round(size * 0.06));
  await page.setContent(`<html><body style="margin:0;background:transparent">
    <div id="icon" style="width:${size}px;height:${size}px;display:grid;place-items:center;
      background:#4B3FE0;border-radius:${radius}px ${radius}px ${radius}px ${tail}px;color:#fff;
      font:800 ${Math.round(size * 0.66)}px/1 'Helvetica Neue',Arial,sans-serif;
      letter-spacing:-0.02em">R</div></body></html>`);
  await page
    .locator("#icon")
    .screenshot({ path: `extension/icons/${size}.png`, omitBackground: true });
}
await browser.close();
