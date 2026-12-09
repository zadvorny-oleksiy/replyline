import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "./supabase";

/** The signed-in owner's assistant (RLS returns only theirs). Redirects guests to login. */
export const getMyAssistant = cache(async () => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/login");
  const { data } = await supabase
    .from("assistants")
    .select("id, name, greeting, accent_color, instructions, monthly_message_limit")
    .single();
  if (!data) redirect("/login");
  return { ...data, email: (claims.claims.email as string | undefined) ?? "" };
});

function monthStartUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

/** AI answers this month and documents stored, for the plan meters. */
export async function getUsage() {
  const supabase = await createClient();
  const [answers, documents] = await Promise.all([
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("role", "assistant")
      .gte("created_at", monthStartUtc()),
    supabase.from("documents").select("id", { count: "exact", head: true }),
  ]);
  return { answers: answers.count ?? 0, documents: documents.count ?? 0 };
}

export async function getOverview() {
  const assistant = await getMyAssistant();
  const supabase = await createClient();
  const since = monthStartUtc();
  const [documents, conversations, answers, leads, gaps] = await Promise.all([
    supabase.from("documents").select("id", { count: "exact", head: true }),
    supabase
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("role", "assistant")
      .gte("created_at", since),
    supabase.from("leads").select("id", { count: "exact", head: true }).gte("created_at", since),
    supabase
      .from("messages")
      .select("id, conversation_id, created_at")
      .eq("unanswered", true)
      .order("id", { ascending: false })
      .limit(8),
  ]);

  // The question that led to each unanswered reply is the user message just before it.
  const unanswered: { question: string; conversationId: string; at: string }[] = [];
  for (const gap of gaps.data ?? []) {
    const { data: question } = await supabase
      .from("messages")
      .select("content")
      .eq("conversation_id", gap.conversation_id)
      .eq("role", "user")
      .lt("id", gap.id)
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (question) {
      unanswered.push({
        question: question.content,
        conversationId: gap.conversation_id,
        at: gap.created_at,
      });
    }
  }

  return {
    assistant,
    documents: documents.count ?? 0,
    conversations: conversations.count ?? 0,
    answers: answers.count ?? 0,
    leads: leads.count ?? 0,
    unanswered,
  };
}
