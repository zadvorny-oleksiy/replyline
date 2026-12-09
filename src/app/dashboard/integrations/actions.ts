"use server";

import { randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionState } from "@/lib/action-state";
import { enqueueEvent } from "@/server/automations/outbox";
import { assertSafeWebhookUrl } from "@/server/automations/safe-fetch";
import { telegramConfig } from "@/server/automations/telegram";
import { createLinkCode } from "@/server/automations/telegram-link";
import { getMyAssistant } from "@/server/dashboard";
import { createAdminClient } from "@/server/supabase-admin";

// Owners cannot write `integrations` directly (RLS): every change below is validated here and
// applied with the service role, always scoped to the signed-in owner's assistant id.

function done(message: string): ActionState {
  revalidatePath("/dashboard/integrations");
  return { ok: true, message };
}

export async function connectTelegram(): Promise<{ url?: string; error?: string }> {
  const assistant = await getMyAssistant();
  const config = telegramConfig();
  if (!config) return { error: "The Telegram bot is not configured in this environment." };
  const code = await createLinkCode(assistant.id);
  return { url: `https://t.me/${config.username}?start=${code}` };
}

export async function disconnectTelegram() {
  const assistant = await getMyAssistant();
  await createAdminClient()
    .from("integrations")
    .update({ telegram_chat_id: null, telegram_username: null, telegram_connected_at: null })
    .eq("assistant_id", assistant.id);
  revalidatePath("/dashboard/integrations");
}

const webhookSchema = z.object({ url: z.string().trim().max(500) });

export async function saveWebhook(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = webhookSchema.safeParse({ url: formData.get("url") ?? "" });
  if (!parsed.success) return { fieldErrors: { url: ["The URL is too long"] } };
  const assistant = await getMyAssistant();
  let url: string | null = null;
  if (parsed.data.url) {
    try {
      url = (await assertSafeWebhookUrl(parsed.data.url)).toString();
    } catch (error) {
      return { fieldErrors: { url: [error instanceof Error ? error.message : "Invalid URL"] } };
    }
  }
  await createAdminClient()
    .from("integrations")
    .update({ webhook_url: url, updated_at: new Date().toISOString() })
    .eq("assistant_id", assistant.id);
  return done(url ? "Webhook saved." : "Webhook removed.");
}

export async function regenerateSecret() {
  const assistant = await getMyAssistant();
  await createAdminClient()
    .from("integrations")
    .update({ webhook_secret: randomBytes(24).toString("hex") })
    .eq("assistant_id", assistant.id);
  revalidatePath("/dashboard/integrations");
}

export async function saveNotifications(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const assistant = await getMyAssistant();
  await createAdminClient()
    .from("integrations")
    .update({
      notify_leads: formData.get("notifyLeads") === "on",
      notify_unanswered: formData.get("notifyUnanswered") === "on",
      updated_at: new Date().toISOString(),
    })
    .eq("assistant_id", assistant.id);
  return done("Saved.");
}

export async function sendTest(): Promise<ActionState> {
  const assistant = await getMyAssistant();
  const admin = createAdminClient();
  const { data } = await admin
    .from("integrations")
    .select("telegram_chat_id, webhook_url")
    .eq("assistant_id", assistant.id)
    .single();
  if (!data?.telegram_chat_id && !data?.webhook_url) {
    return { message: "Connect Telegram or add a webhook first." };
  }
  await enqueueEvent(admin, assistant.id, {
    event: "test",
    data: { message: "If you can read this, notifications from Replyline work." },
  });
  return done("Test sent. Check the delivery log below in a few seconds.");
}
