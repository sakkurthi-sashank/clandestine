import { z } from "zod";

import { looksLikeSecret } from "@/lib/secrets";
import { repositorySchema } from "@/lib/triggers";

export const MEMORY_MAX_LENGTH = 500;

export const MEMORY_BUDGET = 6000;

export const MEMORY_SOURCES = ["manual", "mention", "session"] as const;

export type MemorySource = (typeof MEMORY_SOURCES)[number];

export const memorySourceSchema = z.enum(MEMORY_SOURCES);

export const memoryContentSchema = z
  .string()
  .trim()
  .min(1, "Write what Clandestine should remember.")
  .max(MEMORY_MAX_LENGTH, `Keep it under ${MEMORY_MAX_LENGTH} characters.`)
  .refine(
    (value) => !looksLikeSecret(value),
    "This looks like it contains a secret. Keep keys and tokens out of memory.",
  );

export const memoryInputSchema = z.object({
  content: memoryContentSchema,
  repository: repositorySchema.or(z.literal("")),
});

export type MemoryInput = z.infer<typeof memoryInputSchema>;

const LEADING_MENTIONS = /^(?:\s*@[\w.[\]-]+[\s,:]*)+/;
const REMEMBER_COMMAND = /^remember(?:\s+that)?\s*[:,-]?\s+([\s\S]+)$/i;
const FORGET_COMMAND = /^forget(?:\s+that)?\s*[:,-]?\s+([\s\S]+)$/i;
const RECALL_COMMAND = /^what\s+do\s+you\s+remember\s*\??$/i;

export type MemoryCommand =
  | { type: "remember"; content: string }
  | { type: "forget"; query: string }
  | { type: "recall" };

export function parseMemoryCommand(text: string): MemoryCommand | null {
  const command = text.replace(LEADING_MENTIONS, "").trim();
  const remember = REMEMBER_COMMAND.exec(command)?.[1]?.trim();
  if (remember) return { type: "remember", content: remember };
  const forget = FORGET_COMMAND.exec(command)?.[1]?.trim();
  if (forget) return { type: "forget", query: forget };
  return RECALL_COMMAND.test(command) ? { type: "recall" } : null;
}

export function sameMemory(a: string, b: string) {
  const normalize = (value: string) =>
    value
      .trim()
      .replace(/\s+/g, " ")
      .replace(/[.!]+$/, "")
      .toLowerCase();
  return normalize(a) === normalize(b);
}
