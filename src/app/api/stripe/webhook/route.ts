import { NextResponse, type NextRequest } from "next/server";
import Stripe from "stripe";

import { handleStripeEvent } from "@/server/billing/webhook";

/**
 * Stripe webhook. The signature is verified against the raw body with STRIPE_WEBHOOK_SECRET;
 * nothing in an unverified request is trusted.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });

  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = await Stripe.webhooks.constructEventAsync(payload, signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    const result = await handleStripeEvent(event);
    return NextResponse.json({ received: true, result });
  } catch (error) {
    console.error("[stripe] webhook failed", event.type, event.id, error);
    // 500 makes Stripe retry the delivery later.
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
