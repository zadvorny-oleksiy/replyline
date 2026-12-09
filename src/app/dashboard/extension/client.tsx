"use client";

import { KeyRound } from "lucide-react";
import { useActionState } from "react";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { CopyButton } from "../integrations/client";
import { createApiKey, type CreateKeyState } from "./actions";

export function CreateKeyForm({ siteUrl }: { siteUrl: string }) {
  const [state, action, pending] = useActionState<CreateKeyState, FormData>(createApiKey, {});
  return (
    <div className="grid gap-4">
      <form action={action} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <FormField
          id="key-name"
          label="Key name"
          hint="So you can tell your browsers apart."
          errors={state.fieldErrors?.name}
        >
          <Input id="key-name" name="name" defaultValue="Chrome" maxLength={60} required />
        </FormField>
        <Button type="submit" disabled={pending} className="sm:mb-6">
          <KeyRound aria-hidden /> {pending ? "Creating…" : "Create key"}
        </Button>
      </form>

      {state.message && !state.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      ) : null}

      {state.key ? (
        <div role="status" className="grid gap-3 rounded-lg bg-muted p-4">
          <p className="text-sm font-medium">
            Your new key. Copy it now: you won&apos;t see it again.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code
              data-testid="new-api-key"
              className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 font-mono text-xs break-all"
            >
              {state.key}
            </code>
            <CopyButton text={state.key} label="Copy key" />
          </div>
          <p className="text-sm text-muted-foreground">
            In the extension settings, paste the key and this address:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-md border bg-background px-3 py-2 font-mono text-xs">
              {siteUrl}
            </code>
            <CopyButton text={siteUrl} label="Copy address" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
