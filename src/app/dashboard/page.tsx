import type { Metadata } from "next";
import Link from "next/link";

import { formatDateTime, formatNumber } from "@/lib/format";
import { getOverview } from "@/server/dashboard";

export const metadata: Metadata = { title: "Overview" };

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {note ? <p className="mt-1 text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
}

export default async function OverviewPage() {
  const data = await getOverview();
  const limit = data.assistant.monthly_message_limit;
  const usedPct = limit ? Math.min(100, Math.round((data.answers / limit) * 100)) : 100;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{data.assistant.name}</h1>
        <p className="text-sm text-muted-foreground">This month at a glance.</p>
      </div>

      {data.documents === 0 ? (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
          <p className="font-medium">Start here: add your first document.</p>
          <p className="mt-1 text-muted-foreground">
            Your assistant answers only from what you give it: an FAQ, price list, opening hours,
            delivery terms.{" "}
            <Link href="/dashboard/knowledge" className="text-primary underline underline-offset-4">
              Add knowledge
            </Link>
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Documents" value={formatNumber(data.documents)} />
        <Stat label="Conversations" value={formatNumber(data.conversations)} note="this month" />
        <Stat label="Leads" value={formatNumber(data.leads)} note="this month" />
        <Stat
          label="AI answers"
          value={`${formatNumber(data.answers)} / ${formatNumber(limit)}`}
          note="monthly plan limit"
        />
      </div>

      <div>
        <div className="mb-1 flex justify-between text-xs text-muted-foreground">
          <span>Plan usage</span>
          <span>
            {usedPct}%{" "}
            {usedPct >= 80 ? (
              <Link href="/dashboard/billing" className="text-primary underline underline-offset-4">
                Upgrade
              </Link>
            ) : null}
          </span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Plan usage"
          aria-valuenow={usedPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-primary" style={{ width: `${usedPct}%` }} />
        </div>
      </div>

      <section className="rounded-xl border">
        <div className="border-b p-4">
          <h2 className="font-medium">Questions your assistant couldn&apos;t answer</h2>
          <p className="text-sm text-muted-foreground">
            Gaps in your knowledge base. Add the missing facts and the assistant will know them.
          </p>
        </div>
        {data.unanswered.length ? (
          <ul className="divide-y">
            {data.unanswered.map((gap) => (
              <li
                key={`${gap.conversationId}-${gap.at}`}
                className="flex items-start justify-between gap-4 p-4 text-sm"
              >
                <span>&ldquo;{gap.question}&rdquo;</span>
                <Link
                  href={`/dashboard/conversations/${gap.conversationId}`}
                  className="shrink-0 text-xs text-primary underline-offset-4 hover:underline"
                >
                  {formatDateTime(gap.at)}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">Nothing yet. 🎉</p>
        )}
      </section>
    </div>
  );
}
