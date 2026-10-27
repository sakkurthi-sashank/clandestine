import { z } from "zod";

import { SupportPriority, SupportTopic } from "@/generated/prisma/enums";

export const SUPPORT_SUBJECT_MAX_LENGTH = 100;
export const SUPPORT_MESSAGE_MAX_LENGTH = 2000;

export const supportRequestSchema = z.object({
  topic: z.enum(SupportTopic, { error: "Choose a topic." }),
  priority: z.enum(SupportPriority),
  subject: z
    .string()
    .trim()
    .min(3, "Add a short subject.")
    .max(
      SUPPORT_SUBJECT_MAX_LENGTH,
      `Keep the subject under ${SUPPORT_SUBJECT_MAX_LENGTH} characters.`,
    ),
  message: z
    .string()
    .trim()
    .min(20, "Describe the issue in a bit more detail.")
    .max(
      SUPPORT_MESSAGE_MAX_LENGTH,
      `Keep your message under ${SUPPORT_MESSAGE_MAX_LENGTH} characters.`,
    ),
});

export type SupportRequestInput = z.infer<typeof supportRequestSchema>;
