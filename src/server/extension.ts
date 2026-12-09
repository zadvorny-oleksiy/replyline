import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { API_KEY_PATTERN } from "@/lib/validation/extension";

import { createAdminClient } from "./supabase-admin";

/**
 * The extension API is called from a browser extension, not from our own pages, so it allows any
 * origin. That is safe because it never uses cookies: every request carries an API key.
 */
export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "86400",
};

/** Requests per key per hour (status checks and saved pages together). */
export const EXTENSION_HOURLY_LIMIT = 120;

export type ExtensionErrorCode =
  "unauthorized" | "rate_limited" | "invalid_request" | "plan_limit" | "server_error";

export function extensionJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: CORS_HEADERS });
}

export function extensionError(code: ExtensionErrorCode, message: string, status: number) {
  return extensionJson({ error: { code, message } }, status);
}

export function preflight() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function hashApiKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

/** A new key. Only the hash is stored; the key is shown to the owner once. */
export function generateApiKey() {
  const key = `rlk_${randomBytes(24).toString("hex")}`;
  return { key, hash: hashApiKey(key), prefix: key.slice(0, 12) };
}

/**
 * Resolves the request's API key to an assistant and counts the request against the key's
 * hourly limit. Returns an error response to send back when the key is missing, unknown,
 * revoked or over the limit.
 */
export async function authenticateExtension(
  request: Request,
): Promise<{ assistantId: string } | { response: Response }> {
  const header = request.headers.get("authorization") ?? "";
  const key = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const unauthorized = {
    response: extensionError(
      "unauthorized",
      "This extension key doesn't work. Create a new one in Replyline → Chrome extension.",
      401,
    ),
  };
  if (!API_KEY_PATTERN.test(key)) return unauthorized;

  const { data, error } = await createAdminClient()
    .rpc("use_api_key", { p_key_hash: hashApiKey(key), p_hourly_limit: EXTENSION_HOURLY_LIMIT })
    .maybeSingle();
  if (error) {
    return { response: extensionError("server_error", "Something went wrong. Try again.", 500) };
  }
  if (!data) return unauthorized;
  if (!data.allowed) {
    return {
      response: extensionError(
        "rate_limited",
        "Too many requests from this key in the last hour. Try again later.",
        429,
      ),
    };
  }
  return { assistantId: data.assistant_id };
}
