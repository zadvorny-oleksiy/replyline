import { describe, expect, it } from "vitest";

import { escapeHtml, telegramText, webhookBody } from "@/lib/automations/events";
import { signWebhook, verifyWebhook } from "@/lib/automations/signature";
import { checkWebhookUrl, isPrivateAddress } from "@/lib/automations/url-safety";

describe("telegramText", () => {
  it("escapes visitor input so it cannot inject Telegram HTML", () => {
    const text = telegramText("Shop <b>", {
      event: "lead.created",
      data: {
        name: "<a href='x'>Eve</a>",
        contact: "eve@x.com",
        note: "1 < 2 & 3",
        conversationUrl: null,
      },
    });
    expect(text).toContain("&lt;a href='x'&gt;Eve&lt;/a&gt;");
    expect(text).toContain("1 &lt; 2 &amp; 3");
    expect(text).toContain("Shop &lt;b&gt;");
    expect(text).not.toContain("Open the conversation");
  });

  it("links to the conversation and quotes the unanswered question", () => {
    const text = telegramText("Lumen", {
      event: "question.unanswered",
      data: { question: "Do you have oat milk?", conversationUrl: 'https://x.example/c/1?a="b"' },
    });
    expect(text).toContain("“Do you have oat milk?”");
    expect(text).toContain('href="https://x.example/c/1?a=&quot;b&quot;"');
  });

  it("clips very long notes", () => {
    const text = telegramText("Lumen", {
      event: "lead.created",
      data: { name: "A", contact: "a@b.co", note: "x".repeat(2000), conversationUrl: null },
    });
    expect(text.length).toBeLessThan(700);
  });

  it("describes plan changes both ways", () => {
    expect(telegramText("Lumen", { event: "plan.changed", data: { plan: "pro" } })).toContain(
      "Pro",
    );
    expect(telegramText("Lumen", { event: "plan.changed", data: { plan: "free" } })).toContain(
      "Free",
    );
  });
});

describe("escapeHtml", () => {
  it("escapes the three characters Telegram HTML cares about", () => {
    expect(escapeHtml("a & <b>")).toBe("a &amp; &lt;b&gt;");
  });
});

describe("webhook signature", () => {
  const body = webhookBody({
    id: 7,
    assistantId: "a",
    createdAt: "2026-12-09T10:00:00Z",
    event: { event: "test", data: { message: "hi" } },
  });

  it("produces a body with the event name and data", () => {
    expect(JSON.parse(body)).toEqual({
      id: 7,
      event: "test",
      createdAt: "2026-12-09T10:00:00Z",
      assistantId: "a",
      data: { message: "hi" },
    });
  });

  it("verifies a genuine signature and rejects tampering, a wrong secret and replays", () => {
    const now = 1_800_000_000_000;
    const ts = String(now / 1000);
    const sig = signWebhook("secret", ts, body);
    expect(sig).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(verifyWebhook("secret", ts, body, sig, 300, now)).toBe(true);
    expect(verifyWebhook("secret", ts, body.replace("hi", "ho"), sig, 300, now)).toBe(false);
    expect(verifyWebhook("other", ts, body, sig, 300, now)).toBe(false);
    expect(verifyWebhook("secret", ts, body, sig, 300, now + 3_600_000)).toBe(false);
  });
});

describe("webhook URL safety", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.20.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "0.0.0.0",
    "::1",
    "fd00::1",
    "::ffff:127.0.0.1",
  ])("%s is private", (ip) => expect(isPrivateAddress(ip)).toBe(true));

  it.each(["8.8.8.8", "172.32.0.1", "142.250.0.1", "2001:4860:4860::8888"])("%s is public", (ip) =>
    expect(isPrivateAddress(ip)).toBe(false),
  );

  it("accepts public https URLs only", () => {
    expect(checkWebhookUrl("https://hooks.zapier.com/x").ok).toBe(true);
    expect(checkWebhookUrl("http://hooks.zapier.com/x").ok).toBe(false);
    expect(checkWebhookUrl("https://localhost/x").ok).toBe(false);
    expect(checkWebhookUrl("https://127.0.0.1/x").ok).toBe(false);
    expect(checkWebhookUrl("https://[::1]/x").ok).toBe(false);
    expect(checkWebhookUrl("https://169.254.169.254/latest").ok).toBe(false);
    expect(checkWebhookUrl("https://user:pass@example.com").ok).toBe(false);
    expect(checkWebhookUrl("ftp://example.com").ok).toBe(false);
    expect(checkWebhookUrl("not a url").ok).toBe(false);
  });

  it("allows local http only in development mode", () => {
    expect(checkWebhookUrl("http://127.0.0.1:9000/hook", true).ok).toBe(true);
    expect(checkWebhookUrl("file:///etc/passwd", true).ok).toBe(false);
  });
});
