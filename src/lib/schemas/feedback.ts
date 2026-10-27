import { z } from "zod";

import { FeedbackCategory } from "@/generated/prisma/enums";

export const FEEDBACK_MESSAGE_MAX_LENGTH = 2000;

export const feedbackSchema = z.object({
  category: z.enum(FeedbackCategory, { error: "Choose a feedback type." }),
  rating: z.number().int().min(1).max(5).nullable(),
  message: z
    .string()
    .trim()
    .min(10, "Add a few more details so we can act on it.")
    .max(
      FEEDBACK_MESSAGE_MAX_LENGTH,
      `Keep your feedback under ${FEEDBACK_MESSAGE_MAX_LENGTH} characters.`,
    ),
  allowContact: z.boolean(),
});

export type FeedbackInput = z.infer<typeof feedbackSchema>;
