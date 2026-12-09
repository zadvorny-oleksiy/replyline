import type { ReactNode } from "react";

import { Label } from "@/components/ui/label";

/** Label + control + hint/error, with the error wired to the control via aria-describedby. */
export function FormField({
  id,
  label,
  hint,
  errors,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  errors?: string[];
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !errors?.length ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {errors?.length ? (
        <p id={`${id}-error`} className="text-xs text-destructive" role="alert">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}
