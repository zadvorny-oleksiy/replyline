import { FileText, Globe, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { formatDateTime, formatNumber } from "@/lib/format";
import { getMyAssistant } from "@/server/dashboard";
import { createClient } from "@/server/supabase";

import { deleteDocument } from "./actions";
import { AddKnowledge } from "./forms";

export const metadata: Metadata = { title: "Knowledge" };

const SOURCE_LABELS: Record<string, string> = { file: "File", text: "Text", web: "Web page" };

/** "https://www.shop.example/delivery/" → "shop.example/delivery" */
function displayUrl(url: string) {
  const parsed = new URL(url);
  return (parsed.host.replace(/^www\./, "") + parsed.pathname).replace(/\/$/, "");
}

export default async function KnowledgePage() {
  await getMyAssistant();
  const supabase = await createClient();
  const { data: documents } = await supabase
    .from("documents")
    .select("id, title, source_type, source_url, char_count, chunk_count, created_at, updated_at")
    .order("created_at", { ascending: false });

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Knowledge</h1>
        <p className="text-sm text-muted-foreground">
          Everything your assistant knows. It answers only from these documents.
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Adding pages from your website?{" "}
          <Link
            href="/dashboard/extension"
            className="text-primary underline-offset-4 hover:underline"
          >
            Use the Chrome extension
          </Link>{" "}
          to save a page in one click.
        </p>
      </div>

      <AddKnowledge />

      <section aria-labelledby="docs-heading">
        <h2 id="docs-heading" className="mb-3 font-medium">
          Documents ({documents?.length ?? 0})
        </h2>
        {documents?.length ? (
          <ul className="divide-y rounded-xl border">
            {documents.map((doc) => (
              <li key={doc.id} className="flex items-center gap-3 p-3">
                {doc.source_type === "web" ? (
                  <Globe className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                ) : (
                  <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{doc.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {SOURCE_LABELS[doc.source_type] ?? "Text"} · {formatNumber(doc.char_count)}{" "}
                    characters · {doc.chunk_count} sections ·{" "}
                    {doc.updated_at > doc.created_at
                      ? `updated ${formatDateTime(doc.updated_at)}`
                      : formatDateTime(doc.created_at)}
                  </p>
                  {doc.source_url ? (
                    <a
                      href={doc.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block truncate text-xs text-primary underline-offset-4 hover:underline"
                    >
                      {displayUrl(doc.source_url)}
                    </a>
                  ) : null}
                </div>
                <form action={deleteDocument}>
                  <input type="hidden" name="id" value={doc.id} />
                  <Button
                    type="submit"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete ${doc.title}`}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            No documents yet. Upload your FAQ or paste some text above.
          </p>
        )}
      </section>
    </div>
  );
}
