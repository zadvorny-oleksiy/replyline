import { z } from "zod";

export const MAX_QUESTION_LENGTH = 1000;

export const assistantIdSchema = z.uuid();

export const chatRequestSchema = z.object({
  visitorId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  conversationId: z.uuid().optional(),
  message: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
  pageUrl: z.string().max(500).optional(),
});

export const leadRequestSchema = z.object({
  visitorId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  conversationId: z.uuid().optional(),
  name: z.string().trim().min(1, "Please enter your name").max(100),
  contact: z
    .string()
    .trim()
    .min(3, "Please enter an email or phone number")
    .max(200)
    .refine(
      (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || /^\+?[\d\s().-]{7,20}$/.test(value),
      "Please enter a valid email or phone number",
    ),
  note: z.string().trim().max(1000).default(""),
});

/** One line of the chat response stream (newline-delimited JSON). */
export type ChatStreamEvent =
  | { type: "meta"; conversationId: string }
  | { type: "text"; text: string }
  | {
      type: "done";
      sources: { documentId: string; title: string }[];
      unanswered: boolean;
    }
  | { type: "error"; message: string };
