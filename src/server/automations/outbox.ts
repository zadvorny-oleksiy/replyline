import "server-only";

import { after } from "next/server";

import {
  telegramText,
  webhookBody,
  type AutomationEvent,
  type OperatorEvent,
} from "@/lib/automations/events";
import { signWebhook } from "@/lib/automations/signature";
import type { Database } from "@/lib/supabase/database.types";
import { createAdminClient } from "@/server/supabase-admin";

import { postWebhook } from "./safe-fetch";
import { sendTelegramMessage, telegramConfig, TelegramError } from "./telegram";

type Admin = ReturnType<typeof createAdminClient>;
type OutboxPayload = Database["public"]["Tables"]["outbox"]["Insert"]["payload"];
type Json = Database["public"]["Tables"]["outbox"]["Row"]["payload"];

/** Events are plain JSON objects; the cast only bridges to the generated column type. */
function asPayload(event: AutomationEvent | OperatorEvent): OutboxPayload {
  return event as unknown as OutboxPayload;
}

const MAX_ATTEMPTS = 6;

/**
 * Queues an event for an assistant's connected channels and schedules delivery right after the
 * response is sent. Never throws: notifications must not break the request that caused them.
 */
export async function enqueueEvent(admin: Admin, assistantId: string, event: AutomationEvent) {
  try {
    const { data: integration } = await admin
      .from("integrations")
      .select("telegram_chat_id, webhook_url, notify_leads, notify_unanswered")
      .eq("assistant_id", assistantId)
      .maybeSingle();
    if (!integration) return;

    const wanted =
      event.event === "lead.created"
        ? integration.notify_leads
        : event.event === "question.unanswered"
          ? integration.notify_unanswered
          : true;
    if (!wanted) return;

    const rows: {
      assistant_id: string;
      channel: "telegram" | "webhook";
      event: string;
      payload: Json;
    }[] = [];
    if (integration.telegram_chat_id && telegramConfig()) {
      rows.push({
        assistant_id: assistantId,
        channel: "telegram",
        event: event.event,
        payload: asPayload(event),
      });
    }
    // Billing events are personal notices, not data for the owner's own systems.
    if (
      integration.webhook_url &&
      (event.event === "lead.created" ||
        event.event === "question.unanswered" ||
        event.event === "test")
    ) {
      rows.push({
        assistant_id: assistantId,
        channel: "webhook",
        event: event.event,
        payload: asPayload(event),
      });
    }
    if (rows.length === 0) return;
    const { error } = await admin.from("outbox").insert(rows);
    if (error) throw error;
    scheduleDelivery();
  } catch (error) {
    console.error("[automations] enqueue failed", event.event, error);
  }
}

/** Queues a Telegram message for the platform operator (ADMIN_TELEGRAM_CHAT_ID), if set. */
export async function enqueueOperatorEvent(admin: Admin, event: OperatorEvent) {
  if (!process.env.ADMIN_TELEGRAM_CHAT_ID || !telegramConfig()) return;
  const { error } = await admin.from("outbox").insert({
    assistant_id: null,
    channel: "telegram",
    event: event.event,
    payload: asPayload(event),
  });
  if (error) console.error("[automations] operator enqueue failed", error);
  else scheduleDelivery();
}

function scheduleDelivery() {
  try {
    after(() =>
      deliverDue().catch((error) => console.error("[automations] delivery failed", error)),
    );
  } catch {
    // Outside a request (scripts): the cron route delivers it.
  }
}

/** Sends due notifications. Failed ones retry after 1, 2, 4, 8, 16 minutes, then give up. */
export async function deliverDue(limit = 20) {
  const admin = createAdminClient();
  const { data: jobs, error } = await admin.rpc("claim_outbox", { p_limit: limit });
  if (error) throw new Error(`claim_outbox failed: ${error.message}`);

  let sent = 0;
  for (const job of jobs ?? []) {
    try {
      await deliverOne(admin, job);
      await admin
        .from("outbox")
        .update({ status: "sent", sent_at: new Date().toISOString(), last_error: null })
        .eq("id", job.id);
      sent++;
    } catch (err) {
      const message = (err instanceof Error ? err.message : String(err)).slice(0, 500);
      const gone = err instanceof TelegramError && err.chatGone;
      const finalFailure = gone || job.attempts >= MAX_ATTEMPTS;
      await admin
        .from("outbox")
        .update({
          status: finalFailure ? "failed" : "pending",
          last_error: message,
          next_attempt_at: new Date(Date.now() + 2 ** (job.attempts - 1) * 60_000).toISOString(),
        })
        .eq("id", job.id);
      if (gone && job.assistant_id) {
        // The owner blocked the bot: stop sending there.
        await admin
          .from("integrations")
          .update({ telegram_chat_id: null, telegram_username: null, telegram_connected_at: null })
          .eq("assistant_id", job.assistant_id);
      }
    }
  }
  return { claimed: jobs?.length ?? 0, sent };
}

type Job = {
  id: number;
  assistant_id: string | null;
  channel: string;
  payload: Json;
  created_at: string;
};

async function deliverOne(admin: Admin, job: Job) {
  const event = job.payload as unknown as AutomationEvent | OperatorEvent;

  if (job.assistant_id === null) {
    const chatId = Number(process.env.ADMIN_TELEGRAM_CHAT_ID);
    if (!chatId) throw new Error("ADMIN_TELEGRAM_CHAT_ID is not set");
    await sendTelegramMessage(chatId, telegramText("Replyline", event));
    return;
  }

  const [{ data: integration }, { data: assistant }] = await Promise.all([
    admin
      .from("integrations")
      .select("telegram_chat_id, webhook_url, webhook_secret")
      .eq("assistant_id", job.assistant_id)
      .single(),
    admin.from("assistants").select("name").eq("id", job.assistant_id).single(),
  ]);
  if (!integration || !assistant) throw new Error("Assistant not found");

  if (job.channel === "telegram") {
    if (!integration.telegram_chat_id)
      throw new TelegramError("Telegram is no longer connected", true);
    await sendTelegramMessage(integration.telegram_chat_id, telegramText(assistant.name, event));
    return;
  }

  if (!integration.webhook_url) throw new Error("Webhook URL was removed");
  const body = webhookBody({
    id: job.id,
    assistantId: job.assistant_id,
    createdAt: job.created_at,
    event: event as AutomationEvent,
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  await postWebhook(integration.webhook_url, body, {
    "X-Replyline-Event": event.event,
    "X-Replyline-Delivery": String(job.id),
    "X-Replyline-Timestamp": timestamp,
    "X-Replyline-Signature": signWebhook(integration.webhook_secret, timestamp, body),
  });
}
