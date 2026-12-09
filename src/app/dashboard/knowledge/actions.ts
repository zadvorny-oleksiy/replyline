"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionState } from "@/lib/action-state";
import { textDocumentSchema } from "@/lib/validation/knowledge";
import { extractFileText, ExtractError } from "@/server/extract-text";
import { addDocument, KnowledgeError } from "@/server/knowledge";
import { createClient } from "@/server/supabase";

function failure(error: unknown): ActionState {
  if (error instanceof KnowledgeError || error instanceof ExtractError) {
    return { message: error.message };
  }
  console.error("[knowledge]", error);
  return { message: "Something went wrong. Try again." };
}

export async function addTextDocument(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = textDocumentSchema.safeParse({
    title: formData.get("title"),
    text: formData.get("text"),
  });
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  try {
    const result = await addDocument({ ...parsed.data, sourceType: "text" });
    revalidatePath("/dashboard", "layout");
    return { ok: true, message: `Added “${parsed.data.title}” (${result.chunks} sections).` };
  } catch (error) {
    return failure(error);
  }
}

export async function uploadDocument(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { fieldErrors: { file: ["Choose a file to upload"] } };
  }
  try {
    const text = await extractFileText(file);
    const title = file.name.replace(/\.[^.]+$/, "").slice(0, 200) || "Untitled";
    const result = await addDocument({ title, text, sourceType: "file" });
    revalidatePath("/dashboard", "layout");
    return { ok: true, message: `Added “${title}” (${result.chunks} sections).` };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteDocument(formData: FormData) {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  // RLS limits the delete to the owner's own documents; chunks go with it (cascade).
  await supabase.from("documents").delete().eq("id", id.data);
  revalidatePath("/dashboard", "layout");
}
