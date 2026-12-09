import { describe, expect, it } from "vitest";

import { extractSearchTerms } from "@/lib/search-terms";

describe("extractSearchTerms", () => {
  it("drops English stop words and punctuation", () => {
    expect(extractSearchTerms("How much is the delivery to Lviv?")).toEqual([
      "much",
      "delivery",
      "lviv",
    ]);
  });

  it("works for Ukrainian", () => {
    expect(extractSearchTerms("Скільки коштує доставка у Львів?")).toEqual([
      "скільки",
      "коштує",
      "доставка",
      "львів",
    ]);
  });

  it("removes apostrophes inside words", () => {
    expect(extractSearchTerms("п'ятниця, don't")).toEqual(["пятниця", "dont"]);
  });

  it("de-duplicates and lower-cases", () => {
    expect(extractSearchTerms("Coffee COFFEE coffee beans")).toEqual(["coffee", "beans"]);
  });

  it("returns nothing for small talk", () => {
    expect(extractSearchTerms("Hi! Thank you")).toEqual([]);
  });

  it("strips characters that have meaning in tsquery syntax", () => {
    const terms = extractSearchTerms("price & (beans) | 'espresso':* !decaf");
    for (const term of terms) expect(term).toMatch(/^[\p{L}\p{N}]+$/u);
  });

  it("caps the number of terms", () => {
    const many = Array.from({ length: 40 }, (_, i) => `word${i}`).join(" ");
    expect(extractSearchTerms(many)).toHaveLength(12);
  });
});
