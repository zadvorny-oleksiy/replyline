"use client";

import { useRef } from "react";

const QUESTIONS = [
  "Do you ship abroad?",
  "Is oat milk extra?",
  "Can my café order 5 kg a month?",
  "Чи є у вас без кофеїну?",
];

/**
 * The live demo: the real widget (same page a customer embeds) plus suggested questions that are
 * sent into it with postMessage.
 */
export function LiveDemo({ assistantId }: { assistantId: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  return (
    <div className="grid gap-4">
      <div className="overflow-hidden rounded-[28px] border-[6px] border-[#1B1F3B] bg-white shadow-[0_30px_60px_-30px_rgba(27,31,59,0.45)]">
        <iframe
          ref={frame}
          src={`/embed/${assistantId}?preview=1&scope=landing`}
          title="Live demo: chat with Lumen Coffee Roasters"
          className="block h-[520px] w-full"
        />
      </div>
      <div>
        <p id="try-label" className="mb-2 text-sm text-[#5B6080]">
          Try asking:
        </p>
        <ul aria-labelledby="try-label" className="flex flex-wrap gap-2">
          {QUESTIONS.map((q) => (
            <li key={q}>
              <button
                type="button"
                onClick={() =>
                  frame.current?.contentWindow?.postMessage(
                    { type: "replyline:ask", text: q },
                    window.location.origin,
                  )
                }
                className="rounded-full border border-[#1B1F3B]/15 bg-white px-3.5 py-1.5 text-sm text-[#1B1F3B] transition-colors hover:border-[#4B3FE0] hover:text-[#4B3FE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B3FE0]"
              >
                {q}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
