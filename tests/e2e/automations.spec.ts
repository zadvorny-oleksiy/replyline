import { createServer, type IncomingMessage, type Server } from "node:http";

import { expect, test } from "@playwright/test";

import { verifyWebhook } from "../../src/lib/automations/signature";

/**
 * Telegram and webhook notifications, end to end, with two fake servers standing in for the
 * Telegram Bot API (TELEGRAM_API_URL) and a customer's webhook endpoint.
 */
const TELEGRAM_PORT = Number(
  new URL(process.env.TELEGRAM_API_URL ?? "http://127.0.0.1:55398").port,
);
const HOOK_PORT = 55397;

type Captured = { path: string; headers: IncomingMessage["headers"]; body: string };
const telegram: Captured[] = [];
const hooks: Captured[] = [];
let servers: Server[] = [];

function fake(port: number, sink: Captured[], respond: (c: Captured) => [number, string]) {
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const captured = { path: req.url ?? "", headers: req.headers, body };
      sink.push(captured);
      const [status, text] = respond(captured);
      res.writeHead(status, { "content-type": "application/json" }).end(text);
    });
  });
  return new Promise<Server>((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  servers = await Promise.all([
    fake(TELEGRAM_PORT, telegram, () => [200, JSON.stringify({ ok: true, result: {} })]),
    fake(HOOK_PORT, hooks, () => [200, "ok"]),
  ]);
});

test.afterAll(async () => {
  await Promise.all(servers.map((s) => new Promise((r) => s.close(r))));
});

const secret = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";

test("owner connects Telegram and a webhook; a new lead reaches both", async ({
  page,
  request,
}) => {
  test.skip(!secret, "TELEGRAM_WEBHOOK_SECRET is not set");
  const chatId = Math.floor(Math.random() * 1e9);

  await page.goto("/signup");
  await page.getByLabel("Email").fill(`e2e-auto-${Date.now()}@test.example`);
  await page.getByLabel("Password").fill("e2e-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard\/knowledge$/);

  await page.goto("/dashboard/settings");
  const assistantId = /data-assistant="([0-9a-f-]{36})"/.exec(
    await page.locator("pre code").innerText(),
  )![1]!;

  // 1. Telegram: the dashboard gives a t.me deep link with a one-time code.
  await page.goto("/dashboard/integrations");
  await page.getByRole("button", { name: "Connect Telegram" }).click();
  const link = await page.getByRole("link", { name: "Open the link" }).getAttribute("href");
  const code = new URL(link!).searchParams.get("start")!;
  expect(link).toMatch(/^https:\/\/t\.me\/\w+\?start=/);

  // A forged update without Telegram's secret header is refused.
  const forged = await request.post("/api/telegram/webhook", {
    data: { message: { chat: { id: chatId, type: "private" }, text: `/start ${code}` } },
  });
  expect(forged.status()).toBe(403);

  // The owner presses Start in Telegram.
  const update = (text: string) =>
    request.post("/api/telegram/webhook", {
      headers: { "x-telegram-bot-api-secret-token": secret },
      data: {
        message: { chat: { id: chatId, type: "private" }, from: { username: "e2e_owner" }, text },
      },
    });
  expect((await update(`/start ${code}`)).ok()).toBe(true);
  expect(telegram.at(-1)!.body).toContain("Connected");

  // The code is single-use.
  await update(`/start ${code}`);
  expect(telegram.at(-1)!.body).toContain("expired or was already used");

  await page.reload();
  await expect(page.getByText("Connected as @e2e_owner")).toBeVisible();

  // 2. Webhook: internal addresses are refused in production; this dev server allows the fake one.
  await page.getByLabel("Endpoint URL").fill(`http://127.0.0.1:${HOOK_PORT}/hook`);
  await page.getByRole("button", { name: "Save webhook" }).click();
  await expect(page.getByText("Webhook saved.")).toBeVisible();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy secret" }).click();
  const signingSecret = await page.evaluate(() => navigator.clipboard.readText());
  expect(signingSecret).toMatch(/^[0-9a-f]{48}$/);

  // 3. A visitor leaves a lead in the widget.
  const lead = await request.post(`/api/widget/${assistantId}/lead`, {
    data: {
      visitorId: "visitor-auto-1",
      name: "Taras <script>",
      contact: "+380 67 123 4567",
      note: "Call me",
    },
  });
  expect(lead.ok()).toBe(true);

  await expect
    .poll(
      () =>
        telegram.find((m) => m.body.includes("New lead") && m.body.includes(String(chatId))) ??
        null,
    )
    .not.toBeNull();
  const tgMessage = JSON.parse(telegram.find((m) => m.body.includes("New lead"))!.body) as {
    chat_id: number;
    text: string;
    parse_mode: string;
  };
  expect(tgMessage).toMatchObject({ chat_id: chatId, parse_mode: "HTML" });
  expect(tgMessage.text).toContain("Taras &lt;script&gt;");

  await expect.poll(() => hooks.length).toBeGreaterThan(0);
  const hook = hooks[0]!;
  expect(hook.headers["x-replyline-event"]).toBe("lead.created");
  expect(JSON.parse(hook.body)).toMatchObject({
    event: "lead.created",
    assistantId,
    data: { name: "Taras <script>", contact: "+380 67 123 4567", note: "Call me" },
  });

  // The signature verifies with the secret shown in the dashboard; a wrong secret fails.
  const timestamp = String(hook.headers["x-replyline-timestamp"]);
  const signature = String(hook.headers["x-replyline-signature"]);
  expect(verifyWebhook(signingSecret, timestamp, hook.body, signature)).toBe(true);
  expect(verifyWebhook("wrong-secret", timestamp, hook.body, signature)).toBe(false);

  // 4. The delivery log shows both as sent.
  await page.reload();
  await expect(page.getByText("New lead → Telegram")).toBeVisible();
  await expect(page.getByText("New lead → Webhook")).toBeVisible();
  await expect(
    page.locator("li", { hasText: "New lead → Webhook" }).getByText("sent"),
  ).toBeVisible();

  // 5. /stop disconnects.
  await update("/stop");
  await page.reload();
  await expect(page.getByRole("button", { name: "Connect Telegram" })).toBeVisible();
});

test("the delivery cron requires its secret", async ({ request }) => {
  expect((await request.get("/api/cron/deliver")).status()).toBe(401);
  expect(
    (
      await request.get("/api/cron/deliver", { headers: { authorization: "Bearer nope" } })
    ).status(),
  ).toBe(401);
  const cron = process.env.CRON_SECRET;
  test.skip(!cron, "CRON_SECRET is not set");
  const ok = await request.get("/api/cron/deliver", {
    headers: { authorization: `Bearer ${cron}` },
  });
  expect(ok.status()).toBe(200);
  expect(await ok.json()).toHaveProperty("claimed");
});
