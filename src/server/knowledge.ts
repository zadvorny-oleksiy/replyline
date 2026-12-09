import "server-only";

import { chunkText, normalizeText } from "@/lib/chunking";
import { MAX_DOCUMENT_CHARS } from "@/lib/validation/knowledge";

import { createClient } from "./supabase";

export class KnowledgeError extends Error {}

/**
 * Adds a document to the signed-in owner's knowledge base: stores it and its chunks.
 * Acts as the owner (RLS applies). If inserting chunks fails, the document is removed again.
 */
export async function addDocument(input: {
  title: string;
  text: string;
  sourceType: "file" | "text";
}) {
  const text = normalizeText(input.text);
  if (text.length < 20) throw new KnowledgeError("The document has almost no text.");
  if (text.length > MAX_DOCUMENT_CHARS) {
    throw new KnowledgeError("The document is too long (max 200,000 characters).");
  }
  const chunks = chunkText(text);

  const supabase = await createClient();
  const { data: assistant, error: assistantError } = await supabase
    .from("assistants")
    .select("id")
    .single();
  if (assistantError || !assistant) throw new KnowledgeError("Sign in again to add documents.");

  const { data: doc, error } = await supabase
    .from("documents")
    .insert({
      assistant_id: assistant.id,
      title: input.title,
      source_type: input.sourceType,
      char_count: text.length,
      chunk_count: chunks.length,
    })
    .select("id")
    .single();
  if (error?.code === "P0002") {
    throw new KnowledgeError(
      "You've reached the document limit of your plan. Delete a document or upgrade to Pro.",
    );
  }
  if (error || !doc) throw new KnowledgeError("Could not save the document. Try again.");

  const { error: chunkError } = await supabase.from("chunks").insert(
    chunks.map((content, position) => ({
      document_id: doc.id,
      assistant_id: assistant.id,
      position,
      content,
    })),
  );
  if (chunkError) {
    await supabase.from("documents").delete().eq("id", doc.id);
    throw new KnowledgeError("Could not index the document. Try again.");
  }
  return { id: doc.id, chunks: chunks.length };
}
