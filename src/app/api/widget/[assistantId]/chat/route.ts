import { NextResponse, type NextRequest } from "next/server";

import { getSiteUrl } from "@/lib/env";
import { buildSystemPrompt, MarkerFilter } from "@/lib/prompt";
import {
  assistantIdSchema,
  chatRequestSchema,
  type ChatStreamEvent,
} from "@/lib/validation/widget";
import { canUseAi } from "@/server/ai/budget";
import { AiRefusalError, streamClaudeAnswer } from "@/server/ai/claude";
import { enqueueEvent } from "@/server/automations/outbox";
import { offlineAnswer, streamText } from "@/server/ai/offline";
import {
  checkLimits,
  clientIp,
  getOrCreateConversation,
  getPublicAssistant,
  hashIp,
  loadHistory,
  questionMessage,
  retrieveExcerpts,
  uniqueSources,
} from "@/server/chat";
import { createAdminClient } from "@/server/supabase-admin";

export const maxDuration = 60;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Answers a website visitor's question. Streams newline-delimited JSON events
 * (see ChatStreamEvent): meta → text… → done | error.
 */
export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/widget/[assistantId]/chat">,
) {
  const { assistantId } = await ctx.params;
  if (!assistantIdSchema.safeParse(assistantId).success) return jsonError("Not found", 404);

  const body = chatRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError("Invalid message", 400);
  const { visitorId, message, pageUrl } = body.data;

  const admin = createAdminClient();
  const assistant = await getPublicAssistant(admin, assistantId);
  if (!assistant) return jsonError("Not found", 404);

  const ipHash = hashIp(clientIp(request.headers));
  const limits = await checkLimits(admin, assistant, body.data.conversationId ?? null, ipHash);
  if (!limits.ok) {
    return limits.reason === "monthly"
      ? jsonError(
          "This assistant has reached its monthly message limit. Please use the contact form instead.",
          429,
        )
      : jsonError("Too many messages. Please wait a few minutes and try again.", 429);
  }

  const conversationId = await getOrCreateConversation(admin, {
    assistantId,
    visitorId,
    conversationId: body.data.conversationId,
    ipHash,
    pageUrl,
  });
  const history = await loadHistory(admin, conversationId);
  await admin.from("messages").insert({
    conversation_id: conversationId,
    assistant_id: assistantId,
    role: "user",
    content: message,
  });

  const excerpts = await retrieveExcerpts(admin, assistantId, message);
  const useAi = await canUseAi(admin);
  const sources = uniqueSources(excerpts);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // The visitor may close the chat mid-answer; the answer is still saved, just not sent.
      let open = true;
      const send = (event: ChatStreamEvent) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          open = false;
        }
      };
      send({ type: "meta", conversationId });

      let answer = "";
      let unanswered = false;
      try {
        if (useAi) {
          const filter = new MarkerFilter();
          for await (const delta of streamClaudeAnswer({
            system: buildSystemPrompt(assistant),
            messages: [...history, questionMessage(message, excerpts)],
            signal: request.signal,
          })) {
            const visible = filter.push(delta);
            if (visible) {
              answer += visible;
              send({ type: "text", text: visible });
            }
          }
          const { rest, found } = filter.end();
          if (rest) {
            answer += rest;
            send({ type: "text", text: rest });
          }
          unanswered = found;
        } else {
          const offline = offlineAnswer(excerpts);
          unanswered = offline.unanswered;
          for await (const piece of streamText(offline.text)) {
            answer += piece;
            send({ type: "text", text: piece });
          }
        }

        answer =
          answer.trim() || "Sorry, I couldn't come up with an answer. Please try rephrasing.";
        await admin.from("messages").insert({
          conversation_id: conversationId,
          assistant_id: assistantId,
          role: "assistant",
          content: answer.slice(0, 8000),
          sources: unanswered ? [] : sources,
          unanswered,
          ai_generated: useAi,
        });
        await admin
          .from("conversations")
          .update({ last_message_at: new Date().toISOString() })
          .eq("id", conversationId);
        send({ type: "done", sources: unanswered ? [] : sources, unanswered });
        if (unanswered) {
          await enqueueEvent(admin, assistantId, {
            event: "question.unanswered",
            data: {
              question: message,
              conversationUrl: `${getSiteUrl()}/dashboard/conversations/${conversationId}`,
            },
          });
        }
      } catch (error) {
        if (!(error instanceof AiRefusalError)) console.error("[chat] answer failed", error);
        send({
          type: "error",
          message:
            error instanceof AiRefusalError
              ? "Sorry, I can't help with that here."
              : "Something went wrong. Please try again in a moment.",
        });
      } finally {
        if (open) controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
