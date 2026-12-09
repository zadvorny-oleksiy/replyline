import { chunkText, normalizeText } from "@/lib/chunking";
import { canonicalPageUrl, webPageSchema } from "@/lib/validation/extension";
import {
  authenticateExtension,
  extensionError,
  extensionJson,
  preflight,
} from "@/server/extension";
import { createAdminClient } from "@/server/supabase-admin";

export const OPTIONS = preflight;

/** A 200,000-character page is at most ~800 KB of UTF-8; anything much bigger is refused early. */
const MAX_BODY_BYTES = 1_500_000;

/**
 * Saves a web page sent by the Chrome extension to the key owner's knowledge base. Saving the
 * same URL again replaces the old copy. The plan's document limit applies.
 */
export async function POST(request: Request) {
  const auth = await authenticateExtension(request);
  if ("response" in auth) return auth.response;

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return extensionError("invalid_request", "The page is too long to add.", 413);
  }
  const body = webPageSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return extensionError(
      "invalid_request",
      body.error.issues[0]?.message ?? "Invalid request",
      400,
    );
  }

  const text = normalizeText(body.data.text);
  if (text.length < 20) {
    return extensionError("invalid_request", "The page has almost no text.", 400);
  }
  const chunks = chunkText(text);

  const { data, error } = await createAdminClient()
    .rpc("save_web_document", {
      p_assistant_id: auth.assistantId,
      p_title: body.data.title,
      p_source_url: canonicalPageUrl(body.data.url),
      p_char_count: text.length,
      p_chunks: chunks,
    })
    .single();
  if (error?.code === "P0002") {
    return extensionError(
      "plan_limit",
      "You've reached the document limit of your plan. Delete a document or upgrade to Pro.",
      403,
    );
  }
  if (error || !data) {
    return extensionError("server_error", "Could not save the page. Try again.", 500);
  }

  return extensionJson(
    {
      document: { id: data.document_id, title: body.data.title },
      created: data.created,
      sections: chunks.length,
    },
    data.created ? 201 : 200,
  );
}
