"use client";

import { FileUp, Type } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";

import { addTextDocument, uploadDocument } from "./actions";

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

function UploadForm() {
  const [state, action, pending] = useActionState(uploadDocument, initialActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} action={action} className="grid gap-4">
      <FormField
        id="file"
        label="File"
        hint="PDF, TXT or Markdown, up to 5 MB."
        errors={state.fieldErrors?.file}
      >
        <Input
          id="file"
          name="file"
          type="file"
          accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
          required
          className="h-auto py-2"
        />
      </FormField>
      <Result state={state} />
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Reading the file…" : "Upload"}
      </Button>
    </form>
  );
}

function TextForm() {
  const [state, action, pending] = useActionState(addTextDocument, initialActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} action={action} className="grid gap-4">
      <FormField id="title" label="Title" errors={state.fieldErrors?.title}>
        <Input
          id="title"
          name="title"
          placeholder="e.g. Delivery and returns"
          required
          maxLength={200}
        />
      </FormField>
      <FormField
        id="text"
        label="Text"
        hint="Paste an FAQ, a price list, opening hours… Plain text is fine."
        errors={state.fieldErrors?.text}
      >
        <Textarea id="text" name="text" required rows={8} className="max-h-96" />
      </FormField>
      <Result state={state} />
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Saving…" : "Add text"}
      </Button>
    </form>
  );
}

export function AddKnowledge() {
  const [tab, setTab] = useState<"file" | "text">("file");
  return (
    <section className="rounded-xl border">
      <div role="tablist" aria-label="How to add knowledge" className="flex gap-1 border-b p-2">
        {(
          [
            { id: "file", label: "Upload a file", icon: FileUp },
            { id: "text", label: "Paste text", icon: Type },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => setTab(id)}
            className={cn(
              "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted",
              tab === id && "bg-muted font-medium text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden /> {label}
          </button>
        ))}
      </div>
      <div className="p-4" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "file" ? <UploadForm /> : <TextForm />}
      </div>
    </section>
  );
}
