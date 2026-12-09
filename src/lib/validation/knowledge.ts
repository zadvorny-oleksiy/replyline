import { z } from "zod";

export const MAX_DOCUMENT_CHARS = 200_000;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_EXTENSIONS = [".pdf", ".txt", ".md"] as const;

export const textDocumentSchema = z.object({
  title: z.string().trim().min(1, "Give the document a title").max(200),
  text: z
    .string()
    .trim()
    .min(20, "Add at least a couple of sentences")
    .max(MAX_DOCUMENT_CHARS, "This text is too long (max 200,000 characters)"),
});

export const assistantSettingsSchema = z.object({
  name: z.string().trim().min(1, "Enter your business name").max(80),
  greeting: z.string().trim().min(1, "Enter a greeting").max(300),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #2563eb"),
  instructions: z.string().trim().max(2000),
});

export const credentialsSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters").max(72),
});
