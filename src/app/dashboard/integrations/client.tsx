"use client";

import { Check, Copy, Send } from "lucide-react";
import { useActionState, useState, useTransition } from "react";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";

import { connectTelegram, saveNotifications, saveWebhook, sendTest } from "./actions";

function Result({ state }: { state: ActionState }) {
  if (!state.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cn("text-sm", state.ok ? "text-emerald-700" : "text-destructive")}
    >
      {state.message}
    </p>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : label}
    </Button>
  );
}

export function ConnectTelegramButton() {
  const [pending, start] = useTransition();
  const [state, setState] = useState<{ url?: string; error?: string }>({});
  return (
    <div className="grid gap-2">
      <Button
        type="button"
        disabled={pending}
        className="justify-self-start"
        onClick={() =>
          start(async () => {
            const result = await connectTelegram();
            setState(result);
            if (result.url) window.open(result.url, "_blank", "noopener");
          })
        }
      >
        <Send aria-hidden /> Connect Telegram
      </Button>
      {state.url ? (
        <p className="text-sm text-muted-foreground" role="status">
          Telegram opened in a new tab: press <b>Start</b> there, then refresh this page.
          Didn&apos;t open?{" "}
          <a
            href={state.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-4"
          >
            Open the link
          </a>{" "}
          (valid for 15 minutes).
        </p>
      ) : null}
      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
    </div>
  );
}

export function WebhookForm({ url }: { url: string | null }) {
  const [state, action, pending] = useActionState(saveWebhook, initialActionState);
  return (
    <form action={action} className="grid gap-3">
      <FormField
        id="url"
        label="Endpoint URL"
        hint="Google Sheets (Apps Script web app), Zapier, Make, n8n or your own server. Leave empty to turn off."
        errors={state.fieldErrors?.url}
      >
        <Input
          id="url"
          name="url"
          type="url"
          defaultValue={url ?? ""}
          placeholder="https://script.google.com/macros/s/…/exec"
        />
      </FormField>
      <Result state={state} />
      <Button type="submit" variant="outline" disabled={pending} className="justify-self-start">
        {pending ? "Checking…" : "Save webhook"}
      </Button>
    </form>
  );
}

export function NotificationsForm({ leads, unanswered }: { leads: boolean; unanswered: boolean }) {
  const [state, action, pending] = useActionState(saveNotifications, initialActionState);
  return (
    <form action={action} className="grid gap-3">
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">Notify me about</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="notifyLeads"
            defaultChecked={leads}
            className="size-4 accent-primary"
          />
          New leads
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="notifyUnanswered"
            defaultChecked={unanswered}
            className="size-4 accent-primary"
          />
          Questions the assistant couldn&apos;t answer
        </label>
      </fieldset>
      <Result state={state} />
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={pending}
        className="justify-self-start"
      >
        Save
      </Button>
    </form>
  );
}

export function SendTestButton() {
  const [state, action, pending] = useActionState(async () => sendTest(), initialActionState);
  return (
    <form action={action} className="grid gap-2">
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={pending}
        className="justify-self-start"
      >
        Send a test notification
      </Button>
      <Result state={state} />
    </form>
  );
}
