import { FileText, Trash2 } from "lucide-react";
import type { Metadata } from "next";

import { Button } from "@/components/ui/button";
import { formatDateTime, formatNumber } from "@/lib/format";
import { getMyAssistant } from "@/server/dashboard";
import { createClient } from "@/server/supabase";

import { deleteDocument } from "./actions";
import { AddKnowledge } from "./forms";

export const metadata: Metadata = { title: "Knowledge" };

export default async function KnowledgePage() {
  await getMyAssistant();
  const supabase = await createClient();
  const { data: documents } = await supabase
    .from("documents")
    .select("id, title, source_type, char_count, chunk_count, created_at")
    .order("created_at", { ascending: false });

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Knowledge</h1>
        <p className="text-sm text-muted-foreground">
          Everything your assistant knows. It answers only from these documents.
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
                <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{doc.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {doc.source_type === "file" ? "File" : "Text"} · {formatNumber(doc.char_count)}{" "}
                    characters · {doc.chunk_count} sections · {formatDateTime(doc.created_at)}
                  </p>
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
