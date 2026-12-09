import "server-only";

import type { KnowledgeExcerpt } from "@/lib/prompt";

/**
 * Offline demo mode (no ANTHROPIC_API_KEY): answers with the best-matching excerpt, quoted.
 * Lets the whole product (and its tests) run without an AI key or cost.
 */
export function offlineAnswer(excerpts: KnowledgeExcerpt[]): { text: string; unanswered: boolean } {
  const best = excerpts[0];
  if (!best) {
    return {
      text:
        "I don't have that information yet. Leave your name and contact with the " +
        '"Leave your contact" button and the team will get back to you.',
      unanswered: true,
    };
  }
  const excerpt =
    best.content.length > 600 ? `${best.content.slice(0, 600).trimEnd()}…` : best.content;
  return {
    text: `Here is what I found in "${best.title}":\n\n${excerpt}\n\n(Offline demo mode: this is a quoted excerpt, not an AI answer.)`,
    unanswered: false,
  };
}

/** Yields text in small pieces so the widget shows the same typing effect as with Claude. */
export async function* streamText(text: string): AsyncGenerator<string> {
  for (const piece of text.match(/\S+\s*/g) ?? []) {
    yield piece;
    await new Promise((resolve) => setTimeout(resolve, 12));
  }
}
