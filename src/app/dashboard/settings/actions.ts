"use server";

import { revalidatePath } from "next/cache";

import type { ActionState } from "@/lib/action-state";
import { assistantSettingsSchema } from "@/lib/validation/knowledge";
import { getMyAssistant } from "@/server/dashboard";
import { createClient } from "@/server/supabase";

export async function saveSettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = assistantSettingsSchema.safeParse({
    name: formData.get("name"),
    greeting: formData.get("greeting"),
    accentColor: formData.get("accentColor"),
    instructions: formData.get("instructions") ?? "",
  });
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const assistant = await getMyAssistant();
  const supabase = await createClient();
  const { error } = await supabase
    .from("assistants")
    .update({
      name: parsed.data.name,
      greeting: parsed.data.greeting,
      accent_color: parsed.data.accentColor,
      instructions: parsed.data.instructions,
      updated_at: new Date().toISOString(),
    })
    .eq("id", assistant.id);
  if (error) return { message: "Could not save. Try again." };
  revalidatePath("/dashboard", "layout");
  revalidatePath(`/embed/${assistant.id}`);
  return { ok: true, message: "Saved." };
}
