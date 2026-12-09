"use client";

import { ArrowUp, Send, UserRound, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { MAX_QUESTION_LENGTH, type ChatStreamEvent } from "@/lib/validation/widget";

type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: { title: string }[];
  unanswered?: boolean;
  error?: boolean;
};

type Stored = { visitorId: string; conversationId?: string; messages: Message[] };

/** `scope` keeps separate histories, e.g. the landing-page demo vs. the demo shop site. */
function storageKey(assistantId: string, scope?: string) {
  return scope ? `replyline:${scope}:${assistantId}` : `replyline:${assistantId}`;
}

function newVisitorId() {
  return crypto.randomUUID().replace(/-/g, "");
}

function load(assistantId: string, scope?: string): Stored {
  try {
    const raw = localStorage.getItem(storageKey(assistantId, scope));
    if (raw) {
      const parsed = JSON.parse(raw) as Stored;
      if (typeof parsed.visitorId === "string" && Array.isArray(parsed.messages)) return parsed;
    }
  } catch {
    // Storage blocked (private mode, third-party iframe): start fresh.
  }
  return { visitorId: newVisitorId(), messages: [] };
}

function save(assistantId: string, scope: string | undefined, data: Stored) {
  try {
    localStorage.setItem(
      storageKey(assistantId, scope),
      JSON.stringify({ ...data, messages: data.messages.filter((m) => !m.error).slice(-30) }),
    );
  } catch {
    // Ignore: the chat still works for this page view.
  }
}

/** Readable text colour (black or white) for a hex background. */
function contrastText(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  return luminance > 0.4 ? "#111827" : "#ffffff";
}

export function ChatWidget({
  assistantId,
  name,
  greeting,
  accentColor,
  embedded,
  scope,
}: {
  assistantId: string;
  name: string;
  greeting: string;
  accentColor: string;
  embedded: boolean;
  scope?: string;
}) {
  const [state, setState] = useState<Stored | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [leadOpen, setLeadOpen] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);
  const onAccent = contrastText(accentColor);

  useEffect(() => {
    // localStorage is only available after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(load(assistantId, scope));
  }, [assistantId, scope]);

  useEffect(() => {
    if (state) save(assistantId, scope, state);
    listRef.current?.lastElementChild?.scrollIntoView({ block: "end" });
  }, [assistantId, scope, state]);

  const messages = state?.messages ?? [];

  async function send(event: FormEvent) {
    event.preventDefault();
    await ask(input.trim());
  }

  // The landing page (same origin only) can ask the demo a suggested question.
  const askRef = useRef<(text: string) => Promise<void>>(async () => {});
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; text?: unknown } | null;
      if (data?.type === "replyline:ask" && typeof data.text === "string") {
        void askRef.current(data.text.slice(0, MAX_QUESTION_LENGTH));
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  async function ask(text: string) {
    if (!text || busy || !state) return;
    setInput("");
    setBusy(true);
    setState(
      (s) =>
        s && {
          ...s,
          messages: [
            ...s.messages,
            { role: "user", content: text },
            { role: "assistant", content: "" },
          ],
        },
    );

    const update = (fn: (m: Message) => Message) =>
      setState((s) => {
        if (!s) return s;
        const next = [...s.messages];
        next[next.length - 1] = fn(next[next.length - 1]!);
        return { ...s, messages: next };
      });

    try {
      const response = await fetch(`/api/widget/${assistantId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visitorId: state.visitorId,
          conversationId: state.conversationId,
          message: text,
          pageUrl: document.referrer || undefined,
        }),
      });
      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        update((m) => ({
          ...m,
          content: body?.error ?? "Something went wrong. Please try again.",
          error: true,
        }));
        return;
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as ChatStreamEvent;
          if (event.type === "meta") {
            setState((s) => s && { ...s, conversationId: event.conversationId });
          } else if (event.type === "text") {
            update((m) => ({ ...m, content: m.content + event.text }));
          } else if (event.type === "done") {
            update((m) => ({ ...m, sources: event.sources, unanswered: event.unanswered }));
            if (event.unanswered) setLeadOpen(true);
          } else if (event.type === "error") {
            update((m) => ({ ...m, content: event.message, error: true }));
          }
        }
      }
    } catch {
      update((m) => ({ ...m, content: "Connection lost. Please try again.", error: true }));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    askRef.current = ask;
  });

  return (
    <div className="flex h-dvh flex-col bg-white text-gray-900">
      <header
        className="flex items-center justify-between gap-2 px-4 py-3"
        style={{ background: accentColor, color: onAccent }}
      >
        <div className="min-w-0">
          <p className="truncate font-semibold">{name}</p>
          <p className="text-xs opacity-80">AI assistant · answers from {name}&apos;s info</p>
        </div>
        {embedded ? (
          <button
            type="button"
            aria-label="Close chat"
            onClick={() => window.parent.postMessage({ type: "replyline:close" }, "*")}
            className="rounded-md p-1 hover:bg-black/10"
          >
            <X className="size-5" aria-hidden />
          </button>
        ) : null}
      </header>

      <ol
        ref={listRef}
        className="flex-1 space-y-3 overflow-y-auto p-4"
        aria-live="polite"
        aria-label="Chat messages"
      >
        <li className="flex">
          <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-gray-100 px-3 py-2 text-sm">
            {greeting}
          </div>
        </li>
        {messages.map((message, index) => (
          <li key={index} className={message.role === "user" ? "flex justify-end" : "flex"}>
            <div
              className={
                message.role === "user"
                  ? "max-w-[85%] rounded-2xl rounded-br-sm px-3 py-2 text-sm whitespace-pre-wrap"
                  : `max-w-[85%] rounded-2xl rounded-bl-sm px-3 py-2 text-sm whitespace-pre-wrap ${message.error ? "bg-red-50 text-red-800" : "bg-gray-100"}`
              }
              style={
                message.role === "user" ? { background: accentColor, color: onAccent } : undefined
              }
            >
              {message.content || (
                <span className="inline-flex gap-1" aria-label="Assistant is typing">
                  <span className="size-1.5 animate-bounce rounded-full bg-gray-400" />
                  <span className="size-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:150ms]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:300ms]" />
                </span>
              )}
              {message.sources?.length ? (
                <p className="mt-1.5 text-[11px] text-gray-500">
                  Source: {message.sources.map((s) => s.title).join(", ")}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      {leadOpen ? (
        <LeadForm
          assistantId={assistantId}
          visitorId={state?.visitorId}
          conversationId={state?.conversationId}
          accentColor={accentColor}
          onAccent={onAccent}
          onClose={() => setLeadOpen(false)}
        />
      ) : (
        <div className="px-4 pb-1">
          <button
            type="button"
            onClick={() => setLeadOpen(true)}
            className="inline-flex items-center gap-1 text-xs text-gray-500 underline-offset-2 hover:underline"
          >
            <UserRound className="size-3.5" aria-hidden /> Leave your contact
          </button>
        </div>
      )}

      <form onSubmit={send} className="flex items-end gap-2 border-t p-3">
        <label htmlFor="chat-input" className="sr-only">
          Your question
        </label>
        <textarea
          id="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          rows={1}
          maxLength={MAX_QUESTION_LENGTH}
          placeholder="Ask a question…"
          disabled={!state}
          className="field-sizing-content max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-gray-500"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label="Send message"
          className="grid size-10 shrink-0 place-items-center rounded-xl disabled:opacity-40"
          style={{ background: accentColor, color: onAccent }}
        >
          <ArrowUp className="size-5" aria-hidden />
        </button>
      </form>
      <p className="pb-2 text-center text-[10px] text-gray-400">
        Powered by Replyline · AI can make mistakes
      </p>
    </div>
  );
}

function LeadForm({
  assistantId,
  visitorId,
  conversationId,
  accentColor,
  onAccent,
  onClose,
}: {
  assistantId: string;
  visitorId?: string;
  conversationId?: string;
  accentColor: string;
  onAccent: string;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!visitorId) return;
    const form = new FormData(event.currentTarget);
    setStatus("sending");
    setError(null);
    const response = await fetch(`/api/widget/${assistantId}/lead`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitorId,
        conversationId,
        name: form.get("name"),
        contact: form.get("contact"),
        note: form.get("note") ?? "",
      }),
    }).catch(() => null);
    if (response?.ok) {
      setStatus("sent");
      return;
    }
    const body = (await response?.json().catch(() => null)) as { error?: string } | null;
    setError(body?.error ?? "Could not send. Try again.");
    setStatus("idle");
  }

  if (status === "sent") {
    return (
      <div
        className="mx-3 mb-2 rounded-xl border bg-emerald-50 p-3 text-sm text-emerald-900"
        role="status"
      >
        Thanks! The team will contact you soon.{" "}
        <button type="button" onClick={onClose} className="underline">
          Close
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="mx-3 mb-2 grid gap-2 rounded-xl border bg-gray-50 p-3"
      aria-label="Leave your contact"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">Leave your contact and we&apos;ll get back to you</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close contact form"
          className="rounded p-0.5 hover:bg-gray-200"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <label className="sr-only" htmlFor="lead-name">
        Name
      </label>
      <input
        id="lead-name"
        name="name"
        required
        maxLength={100}
        placeholder="Your name"
        autoComplete="name"
        className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm"
      />
      <label className="sr-only" htmlFor="lead-contact">
        Email or phone
      </label>
      <input
        id="lead-contact"
        name="contact"
        required
        maxLength={200}
        placeholder="Email or phone"
        autoComplete="email"
        className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm"
      />
      <label className="sr-only" htmlFor="lead-note">
        Message (optional)
      </label>
      <input
        id="lead-note"
        name="note"
        maxLength={1000}
        placeholder="Message (optional)"
        className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm"
      />
      {error ? (
        <p className="text-xs text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={status === "sending"}
        className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-50"
        style={{ background: accentColor, color: onAccent }}
      >
        <Send className="size-4" aria-hidden /> {status === "sending" ? "Sending…" : "Send contact"}
      </button>
    </form>
  );
}
