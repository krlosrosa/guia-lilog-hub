import type { z } from 'zod';

export abstract class AiChatProviderPort {
  abstract complete<TSchema extends z.ZodType>(input: {
    system: string;
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
    outputSchema: TSchema;
    maxOutputTokens: number;
    consumer: string;
  }): Promise<z.infer<TSchema>>;
}
