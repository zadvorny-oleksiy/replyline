/**
 * Turns what the owner typed into a Replyline origin, e.g. "replyline.app/dashboard" →
 * "https://replyline.app". Plain http is accepted only for this computer (development), so the
 * extension key is never sent unencrypted over the internet.
 *
 * @param {string} input
 * @returns {string}
 */
export function normalizeServerUrl(input) {
  const value = String(input ?? "").trim();
  if (!value) throw new Error("Enter the address of your Replyline.");
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  let url;
  try {
    url = new URL(withScheme);
  } catch {
    throw new Error("That doesn't look like a web address.");
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol === "http:" && !local) {
    throw new Error("Use an https:// address.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Use an https:// address.");
  }
  return url.origin;
}

/** Extension keys are "rlk_" followed by 48 hex characters. */
export const API_KEY_PATTERN = /^rlk_[0-9a-f]{48}$/;
