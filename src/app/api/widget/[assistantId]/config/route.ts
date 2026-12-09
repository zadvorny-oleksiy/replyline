import { NextResponse, type NextRequest } from "next/server";

import { assistantIdSchema } from "@/lib/validation/widget";
import { getPublicAssistant } from "@/server/chat";
import { createAdminClient } from "@/server/supabase-admin";

/** Public look of the widget launcher (read by widget.js on customers' sites). */
export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/widget/[assistantId]/config">,
) {
  const { assistantId } = await ctx.params;
  const headers = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60" };
  if (!assistantIdSchema.safeParse(assistantId).success) {
    return NextResponse.json({ error: "Not found" }, { status: 404, headers });
  }
  const assistant = await getPublicAssistant(createAdminClient(), assistantId);
  if (!assistant) return NextResponse.json({ error: "Not found" }, { status: 404, headers });
  return NextResponse.json(
    { name: assistant.name, accentColor: assistant.accentColor },
    { headers },
  );
}
