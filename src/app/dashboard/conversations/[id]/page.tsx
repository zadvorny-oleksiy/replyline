import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getMyAssistant } from "@/server/dashboard";
import { createClient } from "@/server/supabase";

export const metadata: Metadata = { title: "Conversation" };

const sourcesSchema = z.array(z.object({ title: z.string() })).catch([]);

export default async function ConversationPage({
  params,
}: PageProps<"/dashboard/conversations/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  await getMyAssistant();
  const supabase = await createClient();
  const { data: conversation } = await supabase
    .from("conversations")
    .select(
      "id, created_at, page_url, messages(id, role, content, sources, unanswered, created_at)",
    )
    .eq("id", id)
    .order("id", { referencedTable: "messages", ascending: true })
    .maybeSingle();
  if (!conversation) notFound();

  return (
    <div className="grid gap-4">
      <Link
        href="/dashboard/conversations"
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> All conversations
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">Conversation</h1>
        <p className="text-sm text-muted-foreground">
          Started {formatDateTime(conversation.created_at)}
          {conversation.page_url ? ` on ${conversation.page_url}` : ""}
        </p>
      </div>
      <ol className="grid gap-3">
        {conversation.messages.map((message) => {
          const sources = sourcesSchema.parse(message.sources);
          const isUser = message.role === "user";
          return (
            <li key={message.id} className={cn("flex", isUser ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap",
                  isUser ? "bg-primary text-primary-foreground" : "bg-muted",
                )}
              >
                <p className="sr-only">{isUser ? "Visitor:" : "Assistant:"}</p>
                {message.content}
                {!isUser && (sources.length || message.unanswered) ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {message.unanswered ? (
                      <span className="font-medium text-amber-700">Not in your knowledge base</span>
                    ) : (
                      `Sources: ${sources.map((s) => s.title).join(", ")}`
                    )}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
