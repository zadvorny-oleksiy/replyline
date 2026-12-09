import "server-only";

import { createHash } from "node:crypto";

import type Anthropic from "@anthropic-ai/sdk";

import { buildQuestionBlock, type KnowledgeExcerpt } from "@/lib/prompt";
import { extractSearchTerms } from "@/lib/search-terms";

import { createAdminClient } from "./supabase-admin";

type Admin = ReturnType<typeof createAdminClient>;

export const LIMITS = {
  /** User messages per conversation per window. */
  perConversation: 20,
  /** User messages per visitor IP per window (all conversations of one assistant). */
  perIp: 40,
  windowMinutes: 10,
  historyMessages: 8,
  excerpts: 6,
} as const;

export type PublicAssistant = {
  id: string;
  name: string;
  greeting: string;
  accentColor: string;
  instructions: string;
  monthlyMessageLimit: number;
};

export async function getPublicAssistant(
  admin: Admin,
  id: string,
): Promise<PublicAssistant | null> {
  const { data } = await admin
    .from("assistants")
    .select("id, name, greeting, accent_color, instructions, monthly_message_limit")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    greeting: data.greeting,
    accentColor: data.accent_color,
    instructions: data.instructions,
    monthlyMessageLimit: data.monthly_message_limit,
  };
}

export function hashIp(ip: string | null): string | null {
  if (!ip) return null;
  const secret = process.env.IP_HASH_SECRET ?? "";
  return createHash("sha256").update(`${secret}:${ip}`).digest("hex");
}

export function clientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim() || null;
  return headers.get("x-real-ip");
}

function monthStartUtc(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export type LimitResult = { ok: true } | { ok: false; reason: "monthly" | "rate" };

export async function checkLimits(
  admin: Admin,
  assistant: PublicAssistant,
  conversationId: string | null,
  ipHash: string | null,
): Promise<LimitResult> {
  const since = new Date(Date.now() - LIMITS.windowMinutes * 60_000).toISOString();

  const monthly = await admin
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("assistant_id", assistant.id)
    .eq("role", "assistant")
    .gte("created_at", monthStartUtc());
  if ((monthly.count ?? 0) >= assistant.monthlyMessageLimit)
    return { ok: false, reason: "monthly" };

  if (conversationId) {
    const recent = await admin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", conversationId)
      .eq("role", "user")
      .gte("created_at", since);
    if ((recent.count ?? 0) >= LIMITS.perConversation) return { ok: false, reason: "rate" };
  }

  if (ipHash) {
    const byIp = await admin
      .from("messages")
      .select("id, conversations!inner(ip_hash)", { count: "exact", head: true })
      .eq("assistant_id", assistant.id)
      .eq("role", "user")
      .eq("conversations.ip_hash", ipHash)
      .gte("created_at", since);
    if ((byIp.count ?? 0) >= LIMITS.perIp) return { ok: false, reason: "rate" };
  }
  return { ok: true };
}

/**
 * Returns the visitor's existing conversation (only if it belongs to this assistant and this
 * visitor), or starts a new one.
 */
export async function getOrCreateConversation(
  admin: Admin,
  input: {
    assistantId: string;
    visitorId: string;
    conversationId?: string;
    ipHash: string | null;
    pageUrl?: string;
  },
): Promise<string> {
  if (input.conversationId) {
    const { data } = await admin
      .from("conversations")
      .select("id")
      .eq("id", input.conversationId)
      .eq("assistant_id", input.assistantId)
      .eq("visitor_id", input.visitorId)
      .maybeSingle();
    if (data) return data.id;
  }
  const { data, error } = await admin
    .from("conversations")
    .insert({
      assistant_id: input.assistantId,
      visitor_id: input.visitorId,
      ip_hash: input.ipHash,
      page_url: input.pageUrl?.slice(0, 500) ?? null,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`Could not start a conversation: ${error?.message}`);
  return data.id;
}

/** Previous turns of the conversation, oldest first, as Claude messages. */
export async function loadHistory(
  admin: Admin,
  conversationId: string,
): Promise<Anthropic.Beta.BetaMessageParam[]> {
  const { data } = await admin
    .from("messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("id", { ascending: false })
    .limit(LIMITS.historyMessages);
  const rows = (data ?? []).reverse();
  // The API requires the first message to be from the user.
  while (rows.length && rows[0]!.role !== "user") rows.shift();
  return rows.map((row) => ({ role: row.role as "user" | "assistant", content: row.content }));
}

export type RetrievedExcerpt = KnowledgeExcerpt & { documentId: string };

export async function retrieveExcerpts(
  admin: Admin,
  assistantId: string,
  question: string,
): Promise<RetrievedExcerpt[]> {
  const terms = extractSearchTerms(question);
  if (terms.length === 0) return [];
  const { data, error } = await admin.rpc("match_chunks", {
    p_assistant_id: assistantId,
    p_terms: terms,
    p_query: question,
    p_limit: LIMITS.excerpts,
  });
  if (error) throw new Error(`Search failed: ${error.message}`);
  return (data ?? []).map((row) => ({
    documentId: row.document_id,
    title: row.title,
    content: row.content,
  }));
}

export function uniqueSources(excerpts: RetrievedExcerpt[]) {
  const seen = new Map<string, string>();
  for (const excerpt of excerpts) {
    if (!seen.has(excerpt.documentId)) seen.set(excerpt.documentId, excerpt.title);
  }
  return [...seen].map(([documentId, title]) => ({ documentId, title }));
}

export function questionMessage(
  question: string,
  excerpts: KnowledgeExcerpt[],
): Anthropic.Beta.BetaMessageParam {
  return { role: "user", content: buildQuestionBlock(question, excerpts) };
}
