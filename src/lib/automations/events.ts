/**
 * Automation events and their Telegram texts. Pure (no I/O), unit-tested.
 * Visitor-supplied values (names, messages) are HTML-escaped: Telegram parses the text as HTML.
 */
export type AutomationEvent =
  | {
      event: "lead.created";
      data: { name: string; contact: string; note: string; conversationUrl: string | null };
    }
  | { event: "question.unanswered"; data: { question: string; conversationUrl: string } }
  | { event: "plan.changed"; data: { plan: "free" | "pro" } }
  | { event: "payment.failed"; data: { billingUrl: string } }
  | { event: "test"; data: { message: string } };

/** Events for the platform operator (not an assistant owner). */
export type OperatorEvent = {
  event: "operator.subscription";
  data: { assistantName: string; plan: "free" | "pro"; status: string };
};

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function clip(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function link(url: string | null, label: string) {
  return url ? `\n<a href="${escapeHtml(url).replace(/"/g, "&quot;")}">${label}</a>` : "";
}

export function telegramText(assistantName: string, e: AutomationEvent | OperatorEvent): string {
  const name = escapeHtml(assistantName);
  switch (e.event) {
    case "lead.created": {
      const note = e.data.note ? `\n💬 ${escapeHtml(clip(e.data.note, 500))}` : "";
      return (
        `📥 <b>New lead</b> · ${name}\n\n👤 ${escapeHtml(e.data.name)}\n📞 ${escapeHtml(e.data.contact)}${note}` +
        link(e.data.conversationUrl, "Open the conversation")
      );
    }
    case "question.unanswered":
      return (
        `❓ <b>Question without an answer</b> · ${name}\n\n“${escapeHtml(clip(e.data.question, 500))}”\n\n` +
        "Add this to your knowledge base so the assistant can answer next time." +
        link(e.data.conversationUrl, "Open the conversation")
      );
    case "plan.changed":
      return e.data.plan === "pro"
        ? `🎉 <b>${name}</b> is now on <b>Pro</b>: 2,000 answers a month and up to 100 documents.`
        : `ℹ️ <b>${name}</b> is back on the <b>Free</b> plan (100 answers a month, 5 documents).`;
    case "payment.failed":
      return (
        `⚠️ <b>Payment failed</b> · ${name}\n\nStripe will retry in the next days. ` +
        "Please check your card so Pro stays active." +
        link(e.data.billingUrl, "Open billing")
      );
    case "test":
      return `✅ <b>Test notification</b> · ${name}\n\n${escapeHtml(e.data.message)}`;
    case "operator.subscription":
      return `💳 <b>${escapeHtml(e.data.assistantName)}</b>: plan ${e.data.plan} (Stripe status: ${escapeHtml(e.data.status)})`;
  }
}

/** Body sent to webhook endpoints. */
export function webhookBody(input: {
  id: number;
  assistantId: string;
  createdAt: string;
  event: AutomationEvent;
}) {
  return JSON.stringify({
    id: input.id,
    event: input.event.event,
    createdAt: input.createdAt,
    assistantId: input.assistantId,
    data: input.event.data,
  });
}
