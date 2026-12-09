import { describe, expect, it } from "vitest";

import { DEFAULT_DAILY_AI_ANSWERS, dailyAiAnswerLimit, utcDayStart } from "@/lib/ai-budget";

describe("dailyAiAnswerLimit", () => {
  it("uses the default when unset or invalid", () => {
    expect(dailyAiAnswerLimit(undefined)).toBe(DEFAULT_DAILY_AI_ANSWERS);
    expect(dailyAiAnswerLimit("")).toBe(DEFAULT_DAILY_AI_ANSWERS);
    expect(dailyAiAnswerLimit("lots")).toBe(DEFAULT_DAILY_AI_ANSWERS);
    expect(dailyAiAnswerLimit("-5")).toBe(DEFAULT_DAILY_AI_ANSWERS);
    expect(dailyAiAnswerLimit("2.5")).toBe(DEFAULT_DAILY_AI_ANSWERS);
  });

  it("reads a whole number, including 0 (Claude off)", () => {
    expect(dailyAiAnswerLimit("150")).toBe(150);
    expect(dailyAiAnswerLimit("0")).toBe(0);
  });
});

describe("utcDayStart", () => {
  it("returns midnight UTC of the same day", () => {
    expect(utcDayStart(new Date("2026-12-09T23:47:00+02:00")).toISOString()).toBe(
      "2026-12-09T00:00:00.000Z",
    );
  });
});
