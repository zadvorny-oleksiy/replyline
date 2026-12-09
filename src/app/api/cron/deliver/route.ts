import { timingSafeEqual } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";

import { deliverDue } from "@/server/automations/outbox";
import { createAdminClient } from "@/server/supabase-admin";

export const maxDuration = 60;

function authorized(header: string | null) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Delivers notifications that are due (retries after failures) and prunes the old log.
 * Called by a scheduler (Vercel Cron) with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: NextRequest) {
  if (!authorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await deliverDue(50);
  const { data: pruned } = await createAdminClient().rpc("prune_outbox");
  return NextResponse.json({ ...result, pruned: pruned ?? 0 });
}
