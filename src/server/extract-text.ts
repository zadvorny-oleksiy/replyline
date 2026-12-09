import "server-only";

import { extractText, getDocumentProxy } from "unpdf";

import { ACCEPTED_EXTENSIONS, MAX_UPLOAD_BYTES } from "@/lib/validation/knowledge";

export class ExtractError extends Error {}

function extensionOf(name: string) {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
}

/** Reads the text of an uploaded PDF, TXT or Markdown file. */
export async function extractFileText(file: File): Promise<string> {
  if (file.size === 0) throw new ExtractError("The file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new ExtractError("The file is larger than 5 MB.");
  const ext = extensionOf(file.name);
  if (!(ACCEPTED_EXTENSIONS as readonly string[]).includes(ext)) {
    throw new ExtractError("Upload a PDF, TXT or Markdown file.");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());

  if (ext === ".pdf") {
    // Check the magic bytes, not only the file name.
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") {
      throw new ExtractError("This file is not a valid PDF.");
    }
    try {
      const pdf = await getDocumentProxy(bytes);
      const { text } = await extractText(pdf, { mergePages: false });
      const joined = (Array.isArray(text) ? text : [text]).join("\n\n");
      if (joined.trim().length < 20) {
        throw new ExtractError(
          "No text found in this PDF. Scanned PDFs (images) are not supported yet.",
        );
      }
      return joined;
    } catch (error) {
      if (error instanceof ExtractError) throw error;
      throw new ExtractError("Could not read this PDF.");
    }
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new ExtractError("The file is not UTF-8 text.");
  }
}
