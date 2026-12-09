// Server-side helper (uses node:crypto); kept in lib so it can be unit-tested.
import { createHmac, timingSafeEqual } from "node:crypto";

/** `sha256=` + HMAC-SHA256 of `${timestamp}.${body}`, sent as X-Replyline-Signature. */
export function signWebhook(secret: string, timestamp: string, body: string) {
  return `sha256=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`;
}

/** How a receiver verifies a delivery (documented for customers; used in tests). */
export function verifyWebhook(
  secret: string,
  timestamp: string,
  body: string,
  signature: string,
  toleranceSeconds = 300,
  now = Date.now(),
) {
  if (Math.abs(now / 1000 - Number(timestamp)) > toleranceSeconds) return false;
  const expected = Buffer.from(signWebhook(secret, timestamp, body));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
