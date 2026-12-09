import { getSiteUrl } from "@/lib/env";
import { isPlanId, PLANS } from "@/lib/plans";
import { canonicalPageUrl, sourceUrlSchema } from "@/lib/validation/extension";
import {
  authenticateExtension,
  extensionError,
  extensionJson,
  preflight,
} from "@/server/extension";
import { createAdminClient } from "@/server/supabase-admin";

export const OPTIONS = preflight;

/**
 * What the extension popup shows before saving: which assistant the key belongs to, how many
 * documents the plan allows, and whether the current page is already in the knowledge base.
 */
export async function GET(request: Request) {
  const auth = await authenticateExtension(request);
  if ("response" in auth) return auth.response;

  const rawUrl = new URL(request.url).searchParams.get("url");
  let pageUrl: string | null = null;
  if (rawUrl) {
    const parsed = sourceUrlSchema.safeParse(rawUrl);
    if (!parsed.success) {
      return extensionError("invalid_request", parsed.error.issues[0]!.message, 400);
    }
    pageUrl = canonicalPageUrl(parsed.data);
  }

  const admin = createAdminClient();
  const [assistant, billing, documents, page] = await Promise.all([
    admin.from("assistants").select("name").eq("id", auth.assistantId).single(),
    admin.from("billing").select("plan").eq("assistant_id", auth.assistantId).maybeSingle(),
    admin
      .from("documents")
      .select("id", { count: "exact", head: true })
      .eq("assistant_id", auth.assistantId),
    pageUrl
      ? admin
          .from("documents")
          .select("id, title, updated_at")
          .eq("assistant_id", auth.assistantId)
          .eq("source_url", pageUrl)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (assistant.error || documents.error || page.error) {
    return extensionError("server_error", "Something went wrong. Try again.", 500);
  }

  const plan = isPlanId(billing.data?.plan) ? billing.data.plan : "free";
  const site = getSiteUrl();
  return extensionJson({
    assistant: { name: assistant.data.name },
    plan: { id: plan, name: PLANS[plan].name },
    documents: { count: documents.count ?? 0, limit: PLANS[plan].documents },
    page: page.data
      ? { id: page.data.id, title: page.data.title, updatedAt: page.data.updated_at }
      : null,
    links: {
      knowledge: `${site}/dashboard/knowledge`,
      billing: `${site}/dashboard/billing`,
    },
  });
}
