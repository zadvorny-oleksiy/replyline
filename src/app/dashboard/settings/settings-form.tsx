"use client";

import { useActionState, useState } from "react";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { initialActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";

import { saveSettings } from "./actions";

export function SettingsForm({
  initial,
  onSaved,
}: {
  initial: { name: string; greeting: string; accentColor: string; instructions: string };
  onSaved?: () => void;
}) {
  const [state, action, pending] = useActionState(
    async (prev: typeof initialActionState, data: FormData) => {
      const result = await saveSettings(prev, data);
      if (result.ok) onSaved?.();
      return result;
    },
    initialActionState,
  );
  const [color, setColor] = useState(initial.accentColor);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} className="grid gap-4">
      <FormField id="name" label="Business name" errors={errors.name}>
        <Input id="name" name="name" defaultValue={initial.name} required maxLength={80} />
      </FormField>
      <FormField
        id="greeting"
        label="Greeting"
        hint="The first message visitors see."
        errors={errors.greeting}
      >
        <Input
          id="greeting"
          name="greeting"
          defaultValue={initial.greeting}
          required
          maxLength={300}
        />
      </FormField>
      <FormField id="accentColor" label="Accent colour" errors={errors.accentColor}>
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label="Pick accent colour"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-8 w-10 cursor-pointer rounded border bg-transparent"
          />
          <Input
            id="accentColor"
            name="accentColor"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-32 font-mono"
            pattern="#[0-9a-fA-F]{6}"
          />
        </div>
      </FormField>
      <FormField
        id="instructions"
        label="Extra instructions (optional)"
        hint="Tone and focus, e.g. “Friendly and brief. Mention free delivery over $50 when relevant.”"
        errors={errors.instructions}
      >
        <Textarea
          id="instructions"
          name="instructions"
          defaultValue={initial.instructions}
          maxLength={2000}
          rows={3}
        />
      </FormField>
      {state.message ? (
        <p
          role={state.ok ? "status" : "alert"}
          className={cn("text-sm", state.ok ? "text-emerald-700" : "text-destructive")}
        >
          {state.message}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
