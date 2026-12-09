import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { dailyAiAnswerLimit, utcDayStart } from "@/lib/ai-budget";
import type { Database } from "@/lib/supabase/database.types";

import { isAiConfigured } from "./claude";

/**
 * Whether this answer may use Claude: a key is set and today's Claude answers (all assistants)
 * are under AI_DAILY_ANSWER_LIMIT. Protects a public demo from running up the API bill; over the
 * cap answers fall back to offline mode.
 */
export async function canUseAi(admin: SupabaseClient<Database>) {
  if (!isAiConfigured()) return false;
  const limit = dailyAiAnswerLimit(process.env.AI_DAILY_ANSWER_LIMIT);
  if (limit === 0) return false;
  const { count, error } = await admin
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("ai_generated", true)
    .gte("created_at", utcDayStart().toISOString());
  if (error) return false;
  return (count ?? 0) < limit;
}
