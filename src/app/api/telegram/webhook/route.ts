import { timingSafeEqual } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { escapeHtml } from "@/lib/automations/events";
import { sendTelegramMessage } from "@/server/automations/telegram";
import { redeemLinkCode, unlinkChat } from "@/server/automations/telegram-link";

const updateSchema = z.object({
  message: z
    .object({
      chat: z.object({ id: z.number(), type: z.string() }),
      from: z.object({ username: z.string().optional() }).optional(),
      text: z.string().max(4096).optional(),
    })
    .optional(),
});

function sameSecret(a: string | null, b: string) {
  if (!a) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Telegram bot webhook (the Replyline notifications bot). Telegram sends the secret configured
 * with setWebhook in a header; anything without it is rejected.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  if (!sameSecret(request.headers.get("x-telegram-bot-api-secret-token"), secret)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const update = updateSchema.safeParse(await request.json().catch(() => null));
  const message = update.success ? update.data.message : undefined;
  // Always 200 for updates we don't handle, or Telegram keeps re-sending them.
  if (!message?.text || message.chat.type !== "private") return NextResponse.json({ ok: true });

  const chatId = message.chat.id;
  const [command, arg] = message.text.trim().split(/\s+/, 2);

  try {
    if (command === "/start" && arg) {
      const name = await redeemLinkCode(arg, chatId, message.from?.username ?? null);
      await sendTelegramMessage(
        chatId,
        name
          ? `✅ Connected. You'll get new leads from <b>${escapeHtml(name)}</b> here.\n\nSend /stop to turn notifications off.`
          : "This link has expired or was already used. Open Replyline → Integrations and press “Connect Telegram” again.",
      );
    } else if (command === "/stop") {
      const count = await unlinkChat(chatId);
      await sendTelegramMessage(
        chatId,
        count
          ? "🔕 Notifications turned off. You can reconnect from the Replyline dashboard."
          : "Nothing is connected to this chat.",
      );
    } else {
      await sendTelegramMessage(
        chatId,
        "I'm the Replyline notifications bot. Connect me from your dashboard: Integrations → Connect Telegram.",
      );
    }
  } catch (error) {
    console.error("[telegram] update failed", error);
  }
  return NextResponse.json({ ok: true });
}
