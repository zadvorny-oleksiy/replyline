/**
 * Seeds the demo business "Lumen Coffee Roasters": a demo owner account, its assistant with a
 * fixed id (used by the /demo page) and three knowledge documents.
 *
 * Run: node --env-file=.env.local scripts/seed-demo.ts
 * Idempotent: re-running replaces the demo documents. Uses the service role key.
 */
import { readFileSync } from "node:fs";

import { createClient } from "@supabase/supabase-js";

import { chunkText, normalizeText } from "../src/lib/chunking.ts";

const DEMO_ASSISTANT_ID =
  process.env.NEXT_PUBLIC_DEMO_ASSISTANT_ID ?? "7b0e6a1c-3f2d-4c8e-9a51-2d6f0c4b8e10";
const DEMO_EMAIL = "demo@replyline.example";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "demo-password-123";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY.");

const admin = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  // 1. Demo owner (the trigger creates an assistant for a new user).
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  let user = list.users.find((u) => u.email === DEMO_EMAIL);
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      email_confirm: true,
    });
    if (error) throw error;
    user = data.user;
  }

  // 2. Give the assistant the fixed demo id and its settings.
  const { data: existing } = await admin
    .from("assistants")
    .select("id")
    .eq("owner_id", user.id)
    .single();
  if (!existing) throw new Error("Demo assistant was not created");
  if (existing.id !== DEMO_ASSISTANT_ID) {
    const { error } = await admin
      .from("assistants")
      .update({ id: DEMO_ASSISTANT_ID })
      .eq("id", existing.id);
    if (error) throw error;
  }
  const { error: settingsError } = await admin
    .from("assistants")
    .update({
      name: "Lumen Coffee Roasters",
      greeting: "Hi! I'm Lumen's assistant. Ask me about our coffee, delivery or opening hours ☕",
      accent_color: "#6b4226",
      instructions:
        "Warm and brief. When it fits, mention that subscribers get 10% off and free delivery.",
      monthly_message_limit: 300,
    })
    .eq("id", DEMO_ASSISTANT_ID);
  if (settingsError) throw settingsError;

  // 3. Knowledge documents (replace).
  await admin.from("documents").delete().eq("assistant_id", DEMO_ASSISTANT_ID);
  const docs = [
    { title: "FAQ", file: "faq.md" },
    { title: "Delivery, payment and returns", file: "shipping.md" },
    { title: "Coffee and café menu", file: "menu.md" },
  ];
  for (const doc of docs) {
    const text = normalizeText(
      readFileSync(new URL(`./demo-docs/${doc.file}`, import.meta.url), "utf8"),
    );
    const chunks = chunkText(text);
    const { data: row, error } = await admin
      .from("documents")
      .insert({
        assistant_id: DEMO_ASSISTANT_ID,
        title: doc.title,
        source_type: "text",
        char_count: text.length,
        chunk_count: chunks.length,
      })
      .select("id")
      .single();
    if (error || !row) throw error ?? new Error("insert failed");
    const { error: chunkError } = await admin.from("chunks").insert(
      chunks.map((content, position) => ({
        document_id: row.id,
        assistant_id: DEMO_ASSISTANT_ID,
        position,
        content,
      })),
    );
    if (chunkError) throw chunkError;
    console.log(`  ${doc.title}: ${chunks.length} chunks`);
  }
  console.log(`Demo ready. Assistant ${DEMO_ASSISTANT_ID}, owner ${DEMO_EMAIL}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
