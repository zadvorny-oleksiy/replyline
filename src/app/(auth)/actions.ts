"use server";

import { redirect } from "next/navigation";

import type { ActionState } from "@/lib/action-state";
import { credentialsSchema } from "@/lib/validation/knowledge";
import { createClient } from "@/server/supabase";

function readCredentials(formData: FormData) {
  return credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
}

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = readCredentials(formData);
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { message: "Wrong email or password." };
  redirect("/dashboard");
}

export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = readCredentials(formData);
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp(parsed.data);
  if (error) {
    return {
      message:
        error.code === "user_already_exists"
          ? "An account with this email already exists. Sign in instead."
          : "Could not create the account. Try again.",
    };
  }
  if (!data.session) {
    return { ok: true, message: "Check your email to confirm the account, then sign in." };
  }
  redirect("/dashboard/knowledge");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
