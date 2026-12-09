import type { Metadata } from "next";
import Link from "next/link";

import { formatDateTime } from "@/lib/format";
import { getMyAssistant } from "@/server/dashboard";
import { createClient } from "@/server/supabase";

export const metadata: Metadata = { title: "Conversations" };

export default async function ConversationsPage() {
  await getMyAssistant();
  const supabase = await createClient();
  const { data: conversations } = await supabase
    .from("conversations")
    .select("id, last_message_at, page_url, messages(content, role, unanswered)")
    .order("last_message_at", { ascending: false })
    .order("id", { referencedTable: "messages", ascending: true })
    .limit(50);

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Conversations</h1>
        <p className="text-sm text-muted-foreground">
          What visitors asked your assistant (latest 50).
        </p>
      </div>
      {conversations?.length ? (
        <ul className="divide-y rounded-xl border">
          {conversations.map((conversation) => {
            const first = conversation.messages.find((m) => m.role === "user");
            const count = conversation.messages.filter((m) => m.role === "user").length;
            const gaps = conversation.messages.filter((m) => m.unanswered).length;
            return (
              <li key={conversation.id}>
                <Link
                  href={`/dashboard/conversations/${conversation.id}`}
                  className="flex items-start justify-between gap-4 p-3 hover:bg-muted/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{first?.content ?? "(empty)"}</p>
                    <p className="text-xs text-muted-foreground">
                      {count} {count === 1 ? "question" : "questions"}
                      {gaps ? ` · ${gaps} unanswered` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDateTime(conversation.last_message_at)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          No conversations yet. Try your assistant on the{" "}
          <Link href="/dashboard/settings" className="text-primary underline underline-offset-4">
            settings page
          </Link>
          .
        </p>
      )}
    </div>
  );
}
