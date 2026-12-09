/**
 * Points the Telegram bot at this app's webhook and sets its command menu.
 * Run after deploying: node --env-file=.env.local scripts/telegram-setup.ts https://your-app.example
 */
const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const site = process.argv[2] ?? process.env.NEXT_PUBLIC_SITE_URL;
if (!token || !secret || !site?.startsWith("https://")) {
  throw new Error(
    "Set TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET, and pass the https:// site URL.",
  );
}

async function call(method: string, body: object) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { ok: boolean; description?: string };
  if (!json.ok) throw new Error(`${method}: ${json.description}`);
  console.log(`${method}: ok`);
}

await call("setWebhook", {
  url: `${site.replace(/\/$/, "")}/api/telegram/webhook`,
  secret_token: secret,
  allowed_updates: ["message"],
});
await call("setMyCommands", {
  commands: [{ command: "stop", description: "Turn notifications off" }],
});

export {};
