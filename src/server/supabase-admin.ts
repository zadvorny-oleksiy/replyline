import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getSupabaseEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Service-role client. Bypasses RLS, so it is used only for what an anonymous widget visitor
 * needs and RLS cannot express: reading an assistant's public settings, searching its
 * knowledge base, and recording conversations, messages and leads. Every caller validates
 * input and scopes queries to one assistant id.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is not set (see .env.example).");
  const { supabaseUrl } = getSupabaseEnv();
  return createClient<Database>(supabaseUrl, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
