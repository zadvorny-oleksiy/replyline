import "server-only";

import Anthropic from "@anthropic-ai/sdk";

const DEFAULT_MODEL = "claude-opus-5-5";

let client: Anthropic | null = null;

export function isAiConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

function getClient() {
  // Retries (2 by default) are built into the SDK; keep the wait bounded for a chat widget.
  client ??= new Anthropic({ timeout: 60_000 });
  return client;
}

export class AiRefusalError extends Error {}

/**
 * Streams an answer from Claude as text deltas.
 *
 * - Effort "low": short, factual chat replies don't benefit from deeper thinking.
 * - Server-side refusal fallbacks are on ("default"): if the model declines, the API retries
 *   the same request on a fallback model within the same call.
 */
export async function* streamClaudeAnswer(params: {
  system: string;
  messages: Anthropic.Beta.BetaMessageParam[];
  signal?: AbortSignal;
}): AsyncGenerator<string> {
  const stream = getClient().beta.messages.stream(
    {
      model: process.env.CLAUDE_MODEL || DEFAULT_MODEL,
      max_tokens: 4096,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: params.system,
      messages: params.messages,
    },
    { signal: params.signal },
  );

  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      yield event.delta.text;
    }
  }

  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal") throw new AiRefusalError("The model declined to answer.");
}
