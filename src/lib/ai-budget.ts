/** Claude answers per UTC day across all assistants when AI_DAILY_ANSWER_LIMIT is not set. */
export const DEFAULT_DAILY_AI_ANSWERS = 300;

/** Reads AI_DAILY_ANSWER_LIMIT: a non-negative integer, else the default. 0 turns Claude off. */
export function dailyAiAnswerLimit(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === "") return DEFAULT_DAILY_AI_ANSWERS;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : DEFAULT_DAILY_AI_ANSWERS;
}

export function utcDayStart(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
