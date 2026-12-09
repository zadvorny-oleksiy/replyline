/**
 * Checks for webhook URLs (SSRF protection). An owner-supplied URL must not make the server call
 * internal services (localhost, private networks, cloud metadata endpoints).
 */
import { isIP } from "node:net";

function ipv4ToInt(ip: string) {
  return ip.split(".").reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0;
}

const PRIVATE_V4: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

export function isPrivateAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    const n = ipv4ToInt(ip);
    return PRIVATE_V4.some(([base, bits]) => {
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
      return (n & mask) === (ipv4ToInt(base) & mask);
    });
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
    if (mapped) return isPrivateAddress(mapped[1]!);
    return (
      lower === "::" ||
      lower === "::1" ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("fe80") ||
      lower.startsWith("ff")
    );
  }
  return true; // not an IP at all: treat as unsafe
}

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: string };

/** Static checks that need no DNS. `allowPrivate` is for local development and tests only. */
export function checkWebhookUrl(raw: string, allowPrivate = false): UrlCheck {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "Enter a full URL starting with https://" };
  }
  if (url.username || url.password)
    return { ok: false, reason: "URLs with passwords are not allowed" };
  if (allowPrivate) {
    if (url.protocol !== "https:" && url.protocol !== "http:")
      return { ok: false, reason: "Use https://" };
    return { ok: true, url };
  }
  if (url.protocol !== "https:") return { ok: false, reason: "Use an https:// URL" };
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal") ||
    host.endsWith(".local")
  ) {
    return { ok: false, reason: "Internal addresses are not allowed" };
  }
  if (isIP(host) && isPrivateAddress(host))
    return { ok: false, reason: "Internal addresses are not allowed" };
  return { ok: true, url };
}
