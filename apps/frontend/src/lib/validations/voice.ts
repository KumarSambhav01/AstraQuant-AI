import { z } from "zod";

import { ASSISTANT_NAME_PATTERN } from "@/lib/voice/voice-talk";

/** Mirrors backend UpdateProfileDto.assistantName: 2–20 letters in any script. */
export const assistantNameSchema = z.object({
  assistantName: z
    .string()
    .trim()
    .transform((value) => value.normalize("NFC"))
    .pipe(
      z
        .string()
        .regex(
          ASSISTANT_NAME_PATTERN,
          "Use 2–20 letters (any language), without spaces, digits or symbols",
        ),
    ),
});

export type AssistantNameInput = z.input<typeof assistantNameSchema>;
export type AssistantNameValues = z.output<typeof assistantNameSchema>;
