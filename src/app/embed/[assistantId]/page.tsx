import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { assistantIdSchema } from "@/lib/validation/widget";
import { getPublicAssistant } from "@/server/chat";
import { createAdminClient } from "@/server/supabase-admin";

import { ChatWidget } from "./chat-widget";

export const metadata: Metadata = { title: "Chat", robots: { index: false } };

export default async function EmbedPage({
  params,
  searchParams,
}: PageProps<"/embed/[assistantId]">) {
  const { assistantId } = await params;
  const { preview, scope } = await searchParams;
  if (!assistantIdSchema.safeParse(assistantId).success) notFound();
  const assistant = await getPublicAssistant(createAdminClient(), assistantId);
  if (!assistant) notFound();
  return (
    <ChatWidget
      assistantId={assistant.id}
      name={assistant.name}
      greeting={assistant.greeting}
      accentColor={assistant.accentColor}
      embedded={preview !== "1"}
      scope={typeof scope === "string" && /^[a-z]{1,20}$/.test(scope) ? scope : undefined}
    />
  );
}
