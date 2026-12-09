import "server-only";

/**
 * Minimal Telegram Bot API client (plain fetch). TELEGRAM_API_URL can point at a fake API in
 * end-to-end tests; it defaults to Telegram.
 */
export function telegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const username = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "");
  if (!token || !username) return null;
  return { token, username };
}

export class TelegramError extends Error {
  constructor(
    message: string,
    /** Telegram says the chat is gone (user blocked the bot / deleted the chat). */
    readonly chatGone = false,
  ) {
    super(message);
  }
}

export async function telegramCall(method: string, payload: Record<string, unknown>) {
  const config = telegramConfig();
  if (!config) throw new TelegramError("Telegram is not configured");
  const base = (process.env.TELEGRAM_API_URL || "https://api.telegram.org").replace(/\/$/, "");
  const response = await fetch(`${base}/bot${config.token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await response.json().catch(() => null)) as {
    ok: boolean;
    description?: string;
    error_code?: number;
  } | null;
  if (!body?.ok) {
    throw new TelegramError(
      `Telegram ${method}: ${body?.description ?? response.status}`,
      body?.error_code === 403 || /chat not found/i.test(body?.description ?? ""),
    );
  }
  return body;
}

/** Sends an HTML-formatted message. Callers escape any user-supplied text. */
export function sendTelegramMessage(chatId: number, html: string) {
  return telegramCall("sendMessage", {
    chat_id: chatId,
    text: html,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
  });
}
