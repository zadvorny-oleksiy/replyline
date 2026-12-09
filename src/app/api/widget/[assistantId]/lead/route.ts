import { NextResponse, type NextRequest } from "next/server";

import { getSiteUrl } from "@/lib/env";
import { assistantIdSchema, leadRequestSchema } from "@/lib/validation/widget";
import { enqueueEvent } from "@/server/automations/outbox";
import { clientIp, getPublicAssistant, hashIp } from "@/server/chat";
import { createAdminClient } from "@/server/supabase-admin";

const LEADS_PER_HOUR_PER_IP = 5;

/** Saves a visitor's contact request for the business owner. */
export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/widget/[assistantId]/lead">,
) {
  const { assistantId } = await ctx.params;
  if (!assistantIdSchema.safeParse(assistantId).success) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const body = leadRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json(
      { error: body.error.issues[0]?.message ?? "Invalid form" },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  if (!(await getPublicAssistant(admin, assistantId))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Only link the lead to a conversation that really belongs to this visitor and assistant.
  let conversationId: string | null = null;
  let ipHash = hashIp(clientIp(request.headers));
  if (body.data.conversationId) {
    const { data } = await admin
      .from("conversations")
      .select("id, ip_hash")
      .eq("id", body.data.conversationId)
      .eq("assistant_id", assistantId)
      .eq("visitor_id", body.data.visitorId)
      .maybeSingle();
    conversationId = data?.id ?? null;
    ipHash ??= data?.ip_hash ?? null;
  }

  if (ipHash) {
    const since = new Date(Date.now() - 60 * 60_000).toISOString();
    const { count } = await admin
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("assistant_id", assistantId)
      .eq("ip_hash", ipHash)
      .gte("created_at", since);
    if ((count ?? 0) >= LEADS_PER_HOUR_PER_IP) {
      return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
    }
  }

  const { error } = await admin.from("leads").insert({
    assistant_id: assistantId,
    conversation_id: conversationId,
    name: body.data.name,
    contact: body.data.contact,
    note: body.data.note,
    ip_hash: ipHash,
  });
  if (error) {
    console.error("[lead] insert failed", error);
    return NextResponse.json({ error: "Could not send. Try again." }, { status: 500 });
  }
  await enqueueEvent(admin, assistantId, {
    event: "lead.created",
    data: {
      name: body.data.name,
      contact: body.data.contact,
      note: body.data.note,
      conversationUrl: conversationId
        ? `${getSiteUrl()}/dashboard/conversations/${conversationId}`
        : null,
    },
  });
  return NextResponse.json({ ok: true });
}
