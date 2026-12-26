import { z } from "zod";

/** Mirrors backend SendMessageDto. */
export const COPILOT_MESSAGE_MAX_LENGTH = 2000;

export const copilotMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Type a question first")
    .max(
      COPILOT_MESSAGE_MAX_LENGTH,
      `Messages can be at most ${COPILOT_MESSAGE_MAX_LENGTH} characters`,
    ),
});

export type CopilotMessageValues = z.infer<typeof copilotMessageSchema>;
