"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { apiKeyNameSchema } from "@/lib/validation/extension";
import { getMyAssistant } from "@/server/dashboard";
import { generateApiKey } from "@/server/extension";
import { createAdminClient } from "@/server/supabase-admin";

export type CreateKeyState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** The new key: returned once, never stored or shown again. */
  key?: string;
};

// Owners cannot write `api_keys` directly (RLS): keys are generated here and only their hash is
// stored, with the service role, scoped to the signed-in owner's assistant.

export async function createApiKey(
  _prev: CreateKeyState,
  formData: FormData,
): Promise<CreateKeyState> {
  const parsed = apiKeyNameSchema.safeParse({ name: formData.get("name") ?? "" });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const assistant = await getMyAssistant();
  const { key, hash, prefix } = generateApiKey();
  const { error } = await createAdminClient().from("api_keys").insert({
    assistant_id: assistant.id,
    name: parsed.data.name,
    key_hash: hash,
    key_prefix: prefix,
  });
  if (error?.code === "P0003") {
    return { message: "You can have up to 5 keys. Revoke one you no longer use." };
  }
  if (error) return { message: "Could not create the key. Try again." };
  revalidatePath("/dashboard/extension");
  return { ok: true, key, message: "Key created." };
}

const revokeSchema = z.object({ id: z.uuid() });

export async function revokeApiKey(formData: FormData) {
  const parsed = revokeSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return;
  const assistant = await getMyAssistant();
  await createAdminClient()
    .from("api_keys")
    .delete()
    .eq("id", parsed.data.id)
    .eq("assistant_id", assistant.id);
  revalidatePath("/dashboard/extension");
}
