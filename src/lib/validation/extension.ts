import { z } from "zod";

import { MAX_DOCUMENT_CHARS } from "./knowledge";

/** Extension API keys: "rlk_" + 48 hex characters (24 random bytes). */
export const API_KEY_PATTERN = /^rlk_[0-9a-f]{48}$/;

export const sourceUrlSchema = z
  .url({ protocol: /^https?$/, message: "Only http and https pages can be added" })
  .max(2000, "The page address is too long");

/** A web page sent by the Chrome extension. */
export const webPageSchema = z.object({
  title: z.string().trim().min(1, "Give the page a title").max(200, "The title is too long"),
  url: sourceUrlSchema,
  text: z
    .string()
    .trim()
    .min(20, "The page has almost no text")
    .max(MAX_DOCUMENT_CHARS, "The page is too long (max 200,000 characters)"),
});

export const apiKeyNameSchema = z.object({
  name: z.string().trim().min(1, "Name the key, e.g. “Chrome on my laptop”").max(60),
});

/** `https://shop.example/faq#returns` and `https://shop.example/faq` are the same page. */
export function canonicalPageUrl(url: string) {
  const parsed = new URL(url);
  parsed.hash = "";
  return parsed.toString();
}
