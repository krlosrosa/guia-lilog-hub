import type { z } from 'zod';

export abstract class AiTextProviderPort {
  abstract generate<TSchema extends z.ZodType>(input: {
    systemPrompt: string;
    briefing: Array<{ slot: string; question: string; value: string }>;
    directInstruction: string | null;
    outputSchema: TSchema;
  }): Promise<z.infer<TSchema>>;
}
