"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { SettingsForm } from "./settings-form";

export function SettingsAndPreview({
  assistantId,
  snippet,
  initial,
}: {
  assistantId: string;
  snippet: string;
  initial: { name: string; greeting: string; accentColor: string; instructions: string };
}) {
  const [version, setVersion] = useState(0);
  const [copied, setCopied] = useState(false);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="grid content-start gap-6">
        <section className="rounded-xl border p-4">
          <h2 className="mb-4 font-medium">Appearance & behaviour</h2>
          <SettingsForm initial={initial} onSaved={() => setVersion((v) => v + 1)} />
        </section>
        <section className="rounded-xl border p-4">
          <h2 className="font-medium">Add the chat to your website</h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Paste this line before <code>&lt;/body&gt;</code> on every page where the chat should
            appear.
          </p>
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs">
            <code>{snippet}</code>
          </pre>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={async () => {
              await navigator.clipboard.writeText(snippet);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? "Copied" : "Copy code"}
          </Button>
        </section>
      </div>
      <section aria-labelledby="preview-heading" className="grid content-start gap-2">
        <h2 id="preview-heading" className="font-medium">
          Try it
        </h2>
        <p className="text-sm text-muted-foreground">
          A live preview. Messages count toward your plan.
        </p>
        <iframe
          key={version}
          src={`/embed/${assistantId}?preview=1`}
          title="Chat preview"
          className="h-[560px] w-full rounded-2xl border shadow-sm"
        />
      </section>
    </div>
  );
}
