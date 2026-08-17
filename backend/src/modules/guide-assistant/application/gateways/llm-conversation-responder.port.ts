import { z } from 'zod';


export const LlmConversationOutputSchema = z.object({
  intent: z.enum([
    'NEW_QUERY',
    'REFINE',
    'RANK_COMPARE',
    'DETAIL',
    'OUT_OF_SCOPE',
    'ANSWER',
  ]),
  answer: z.string(),
  referencedEstablishmentIds: z.array(z.string()),
  rankCriterion: z.enum(['rating', 'proximity', 'openNow']).optional(),
  detailIndex: z.number().int().positive().optional(),
  detailName: z.string().optional(),
  searchQuery: z.string().optional(),
});

export type LlmConversationOutput = z.infer<typeof LlmConversationOutputSchema>;

export abstract class LlmConversationResponderPort {
  abstract respond(input: {
    city: { id: string; name: string; slug: string };
    message: string;
    previousQuery: string | null;
    recentTurnsSummary: string;
    memoryCandidates: Array<{
      establishmentId: string;
      name: string;
      neighborhood: string | null;
      signals: {
        rating: number;
        proximity: number;
        openNow: number;
      };
    }>;
  }): Promise<LlmConversationOutput | null>;
}
