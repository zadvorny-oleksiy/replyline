import { CheckCircle2, RefreshCw, Sheet, Webhook } from "lucide-react";
import type { Metadata } from "next";

import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { telegramConfig } from "@/server/automations/telegram";
import { getMyAssistant } from "@/server/dashboard";
import { createClient } from "@/server/supabase";

import { disconnectTelegram, regenerateSecret } from "./actions";
import { APPS_SCRIPT } from "./apps-script";
import {
  ConnectTelegramButton,
  CopyButton,
  NotificationsForm,
  SendTestButton,
  WebhookForm,
} from "./client";

export const metadata: Metadata = { title: "Integrations" };

const EVENT_LABELS: Record<string, string> = {
  "lead.created": "New lead",
  "question.unanswered": "Unanswered question",
  "plan.changed": "Plan changed",
  "payment.failed": "Payment failed",
  test: "Test",
};

export default async function IntegrationsPage() {
  await getMyAssistant();
  const supabase = await createClient();
  const [{ data: integration }, { data: deliveries }] = await Promise.all([
    supabase
      .from("integrations")
      .select(
        "telegram_chat_id, telegram_username, telegram_connected_at, webhook_url, webhook_secret, notify_leads, notify_unanswered",
      )
      .single(),
    supabase
      .from("outbox")
      .select("id, channel, event, status, attempts, last_error, created_at")
      .order("id", { ascending: false })
      .limit(15),
  ]);
  const botReady = Boolean(telegramConfig());

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Integrations</h1>
        <p className="text-sm text-muted-foreground">
          Get leads where you already work: in Telegram, a Google Sheet or any tool with webhooks.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section
          className="grid content-start gap-4 rounded-xl border p-4"
          aria-labelledby="tg-heading"
        >
          <div>
            <h2 id="tg-heading" className="font-medium">
              Telegram
            </h2>
            <p className="text-sm text-muted-foreground">
              Instant messages from the Replyline bot.
            </p>
          </div>
          {integration?.telegram_chat_id ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
                Connected
                {integration.telegram_username ? ` as @${integration.telegram_username}` : ""}
                {integration.telegram_connected_at ? (
                  <span className="text-muted-foreground">
                    {" "}
                    · {formatDateTime(integration.telegram_connected_at)}
                  </span>
                ) : null}
              </p>
              <form action={disconnectTelegram}>
                <Button type="submit" variant="ghost" size="sm">
                  Disconnect
                </Button>
              </form>
            </div>
          ) : botReady ? (
            <ConnectTelegramButton />
          ) : (
            <p className="text-sm text-muted-foreground">
              The Telegram bot is not configured in this environment.
            </p>
          )}
          <NotificationsForm
            leads={integration?.notify_leads ?? true}
            unanswered={integration?.notify_unanswered ?? false}
          />
          <SendTestButton />
        </section>

        <section
          className="grid content-start gap-4 rounded-xl border p-4"
          aria-labelledby="wh-heading"
        >
          <div>
            <h2 id="wh-heading" className="flex items-center gap-2 font-medium">
              <Webhook className="size-4" aria-hidden /> Webhook
            </h2>
            <p className="text-sm text-muted-foreground">
              Replyline sends a JSON POST for every new lead and unanswered question.
            </p>
          </div>
          <WebhookForm url={integration?.webhook_url ?? null} />
          {integration?.webhook_secret ? (
            <div className="grid gap-2">
              <p className="text-sm font-medium">Signing secret</p>
              <p className="text-xs text-muted-foreground">
                Each request has{" "}
                <code>
                  X-Replyline-Signature: sha256=HMAC(secret, timestamp + &quot;.&quot; + body)
                </code>{" "}
                and <code>X-Replyline-Timestamp</code>. Verify it to be sure a request came from
                Replyline.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <code className="rounded bg-muted px-2 py-1 text-xs">
                  {integration.webhook_secret.slice(0, 6)}…{integration.webhook_secret.slice(-4)}
                </code>
                <CopyButton text={integration.webhook_secret} label="Copy secret" />
                <form action={regenerateSecret}>
                  <Button type="submit" variant="ghost" size="sm">
                    <RefreshCw aria-hidden /> New secret
                  </Button>
                </form>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      <section className="grid gap-3 rounded-xl border p-4" aria-labelledby="sheets-heading">
        <h2 id="sheets-heading" className="flex items-center gap-2 font-medium">
          <Sheet className="size-4" aria-hidden /> Leads in Google Sheets (no add-ons, 3 minutes)
        </h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Open a Google Sheet → Extensions → Apps Script.</li>
          <li>Replace the code with the script below and save.</li>
          <li>
            Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Deploy.
          </li>
          <li>
            Copy the Web app URL into the Webhook field above and press “Send a test notification”.
          </li>
        </ol>
        <pre className="max-h-64 overflow-auto rounded-lg bg-muted p-3 text-xs">
          <code>{APPS_SCRIPT}</code>
        </pre>
        <div>
          <CopyButton text={APPS_SCRIPT} label="Copy script" />
        </div>
      </section>

      <section aria-labelledby="log-heading">
        <h2 id="log-heading" className="mb-3 font-medium">
          Delivery log
        </h2>
        {deliveries?.length ? (
          <ul className="divide-y rounded-xl border text-sm">
            {deliveries.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <span>
                  {EVENT_LABELS[d.event] ?? d.event} →{" "}
                  {d.channel === "telegram" ? "Telegram" : "Webhook"}
                  {d.last_error && d.status !== "sent" ? (
                    <span className="block text-xs text-muted-foreground">{d.last_error}</span>
                  ) : null}
                </span>
                <span className="flex items-center gap-3 text-xs text-muted-foreground">
                  {formatDateTime(d.created_at)}
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 font-medium",
                      d.status === "sent" && "bg-emerald-100 text-emerald-800",
                      d.status === "failed" && "bg-red-100 text-red-800",
                      (d.status === "pending" || d.status === "sending") &&
                        "bg-amber-100 text-amber-800",
                    )}
                  >
                    {d.status === "pending" && d.attempts > 0
                      ? `retrying (${d.attempts})`
                      : d.status}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            Nothing sent yet.
          </p>
        )}
      </section>
    </div>
  );
}
