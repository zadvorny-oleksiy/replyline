import { describe, expect, it } from "vitest";

import { API_KEY_PATTERN as SERVER_KEY_PATTERN } from "@/lib/validation/extension";
import { canonicalPageUrl, webPageSchema } from "@/lib/validation/extension";

import { API_KEY_PATTERN, normalizeServerUrl } from "../../extension/lib/server-url.js";

describe("normalizeServerUrl (extension settings)", () => {
  it("keeps only the origin and adds https", () => {
    expect(normalizeServerUrl("replyline.example/dashboard/extension")).toBe(
      "https://replyline.example",
    );
    expect(normalizeServerUrl("  https://replyline.example/  ")).toBe("https://replyline.example");
  });

  it("allows plain http only for this computer", () => {
    expect(normalizeServerUrl("http://localhost:3000/")).toBe("http://localhost:3000");
    expect(normalizeServerUrl("http://127.0.0.1:3000")).toBe("http://127.0.0.1:3000");
    expect(() => normalizeServerUrl("http://replyline.example")).toThrow("https://");
  });

  it("rejects empty input and other schemes", () => {
    expect(() => normalizeServerUrl("")).toThrow("Enter the address");
    expect(() => normalizeServerUrl("ftp://replyline.example")).toThrow("https://");
    expect(() => normalizeServerUrl("https://")).toThrow("web address");
  });
});

describe("extension API keys", () => {
  it("uses the same key format in the extension and on the server", () => {
    expect(API_KEY_PATTERN.source).toBe(SERVER_KEY_PATTERN.source);
    expect(API_KEY_PATTERN.test(`rlk_${"a1".repeat(24)}`)).toBe(true);
    expect(API_KEY_PATTERN.test(`rlk_${"A1".repeat(24)}`)).toBe(false);
    expect(API_KEY_PATTERN.test("rlk_short")).toBe(false);
  });
});

describe("webPageSchema", () => {
  const page = { title: "Delivery", url: "https://shop.example/delivery", text: "x".repeat(40) };

  it("accepts an http(s) page", () => {
    expect(webPageSchema.safeParse(page).success).toBe(true);
    expect(webPageSchema.safeParse({ ...page, url: "http://shop.example/" }).success).toBe(true);
  });

  it("rejects other schemes, empty titles and near-empty text", () => {
    expect(webPageSchema.safeParse({ ...page, url: "javascript:alert(1)" }).success).toBe(false);
    expect(webPageSchema.safeParse({ ...page, url: "file:///etc/passwd" }).success).toBe(false);
    expect(webPageSchema.safeParse({ ...page, title: "  " }).success).toBe(false);
    expect(webPageSchema.safeParse({ ...page, text: "too short" }).success).toBe(false);
  });
});

describe("canonicalPageUrl", () => {
  it("treats a page and its #sections as one page", () => {
    expect(canonicalPageUrl("https://shop.example/faq#returns")).toBe("https://shop.example/faq");
    expect(canonicalPageUrl("https://shop.example/faq?lang=uk")).toBe(
      "https://shop.example/faq?lang=uk",
    );
  });
});
