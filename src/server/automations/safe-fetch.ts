import "server-only";

import { lookup } from "node:dns/promises";

import { checkWebhookUrl, isPrivateAddress } from "@/lib/automations/url-safety";

export function allowPrivateWebhooks() {
  // Local development and CI e2e tests only (a fake receiver on 127.0.0.1). Ignored on Vercel,
  // so a deployed app can never be pointed at internal addresses.
  return process.env.ALLOW_PRIVATE_WEBHOOKS === "true" && !process.env.VERCEL;
}

/** Full check of an owner-supplied webhook URL, including where its hostname resolves to. */
export async function assertSafeWebhookUrl(raw: string): Promise<URL> {
  const check = checkWebhookUrl(raw, allowPrivateWebhooks());
  if (!check.ok) throw new Error(check.reason);
  if (allowPrivateWebhooks()) return check.url;
  const addresses = await lookup(check.url.hostname, { all: true }).catch(() => []);
  if (addresses.length === 0) throw new Error("This address could not be found");
  if (addresses.some((a) => isPrivateAddress(a.address))) {
    throw new Error("Internal addresses are not allowed");
  }
  return check.url;
}

/**
 * POSTs JSON to an owner's webhook: re-checks the URL (DNS may have changed since it was saved),
 * 8 s timeout, no redirects followed. Google Apps Script answers a POST with a redirect after
 * running the script, so a redirect from script.google.com counts as delivered.
 */
export async function postWebhook(raw: string, body: string, headers: Record<string, string>) {
  const url = await assertSafeWebhookUrl(raw);
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Replyline-Webhooks/1.0",
      ...headers,
    },
    body,
    redirect: "manual",
    signal: AbortSignal.timeout(8_000),
  });
  const appsScriptRedirect =
    url.hostname === "script.google.com" && response.status >= 300 && response.status < 400;
  if (!response.ok && !appsScriptRedirect)
    throw new Error(`Endpoint answered HTTP ${response.status}`);
}
