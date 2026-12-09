import { describe, expect, it } from "vitest";

import { chunkText, normalizeText } from "@/lib/chunking";

describe("normalizeText", () => {
  it("unifies line endings, trims lines and collapses blank runs", () => {
    expect(normalizeText("a  \r\n\r\n\r\n\t b c ")).toBe("a\n\nb c");
  });

  it("removes NUL characters (Postgres rejects them)", () => {
    expect(normalizeText("a\u0000b")).toBe("ab");
  });
});

describe("chunkText", () => {
  it("returns nothing for empty text", () => {
    expect(chunkText("   \n\n ")).toEqual([]);
  });

  it("keeps a short document as one chunk with its line breaks", () => {
    const text = "Delivery\n- Standard: $5\n- Express: $12";
    expect(chunkText(text)).toEqual([text]);
  });

  it("never produces chunks longer than the target size", () => {
    const paragraph = "This is a sentence about coffee. ".repeat(40);
    const text = Array.from({ length: 6 }, () => paragraph).join("\n\n");
    const chunks = chunkText(text, { size: 500, overlap: 100 });
    expect(chunks.length).toBeGreaterThan(5);
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(500);
  });

  it("hard-splits a single very long word-less run", () => {
    const chunks = chunkText("x".repeat(2000), { size: 300, overlap: 50 });
    expect(chunks.every((c) => c.length <= 300)).toBe(true);
    expect(chunks.join("").replace(/\s/g, "").length).toBeGreaterThanOrEqual(2000);
  });

  it("repeats the end of the previous chunk at the start of the next (overlap)", () => {
    const paragraphs = Array.from(
      { length: 4 },
      (_, i) => `Paragraph ${i} ` + "word ".repeat(60) + `end${i}.`,
    );
    const chunks = chunkText(paragraphs.join("\n\n"), { size: 400, overlap: 80 });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[1]).toContain("end0.");
  });

  it("keeps every fact somewhere in the chunks", () => {
    const facts = Array.from({ length: 30 }, (_, i) => `Fact number ${i} is true.`);
    const chunks = chunkText(facts.join("\n\n"), { size: 200, overlap: 40 });
    for (const fact of facts) expect(chunks.some((c) => c.includes(fact))).toBe(true);
  });
});
