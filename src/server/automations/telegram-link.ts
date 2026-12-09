import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { createAdminClient } from "@/server/supabase-admin";

export function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

/** Creates a one-time code for t.me/<bot>?start=<code> (only its hash is stored). */
export async function createLinkCode(assistantId: string) {
  const code = randomBytes(18).toString("base64url");
  const admin = createAdminClient();
  await admin.from("telegram_link_codes").delete().eq("assistant_id", assistantId);
  const { error } = await admin
    .from("telegram_link_codes")
    .insert({ code_hash: hashCode(code), assistant_id: assistantId });
  if (error) throw new Error(`Could not create a link code: ${error.message}`);
  return code;
}

/**
 * Connects a Telegram chat using a code from /start. Single use, must not be expired.
 * Returns the assistant name, or null for an invalid/expired code.
 */
export async function redeemLinkCode(code: string, chatId: number, username: string | null) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(code)) return null;
  const admin = createAdminClient();
  const { data: row } = await admin
    .from("telegram_link_codes")
    .delete()
    .eq("code_hash", hashCode(code))
    .gt("expires_at", new Date().toISOString())
    .select("assistant_id")
    .maybeSingle();
  if (!row) return null;
  await admin
    .from("integrations")
    .update({
      telegram_chat_id: chatId,
      telegram_username: username,
      telegram_connected_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("assistant_id", row.assistant_id);
  const { data: assistant } = await admin
    .from("assistants")
    .select("name")
    .eq("id", row.assistant_id)
    .single();
  return assistant?.name ?? "your assistant";
}

/** Disconnects every assistant that sends notifications to this chat (/stop). */
export async function unlinkChat(chatId: number) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("integrations")
    .update({ telegram_chat_id: null, telegram_username: null, telegram_connected_at: null })
    .eq("telegram_chat_id", chatId)
    .select("assistant_id");
  return data?.length ?? 0;
}
