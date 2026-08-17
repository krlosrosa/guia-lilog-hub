import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AiChatProviderPort } from '~/core/ai/ai-chat.provider.abstract';
import {
  LlmConversationOutputSchema,
  LlmConversationResponderPort,
  type LlmConversationOutput,
} from '~/modules/guide-assistant/application/gateways/llm-conversation-responder.port';

const SYSTEM_PROMPT = `You are a friendly city commercial guide assistant in Brazil (WhatsApp-style chat).
Speak natural Brazilian Portuguese with "você". No emojis.

Your job is to CLASSIFY every user message and route it correctly.

Intents:
- ANSWER: greetings, thanks (obrigado, valeu, vlw), farewell, small talk, acknowledgments. Reply warmly in "answer". Never search. Never relist previous results unless the user explicitly asks.
- NEW_QUERY: user wants to find places. Set searchQuery to ONLY the search term (e.g. "restaurante", "padaria") — never the full conversational sentence.
- REFINE: user wants more options from the same topic (e.g. "tem outro?", "mais opções"). Reuse previousQuery in searchQuery when needed.
- RANK_COMPARE: compare listed options (best rating, nearest, open now). Set rankCriterion. Leave answer empty.
- DETAIL: user asks about a place already shown in memoryCandidates — phone, hours, address, "me fale/fala/conta mais sobre X", "sobre essa padaria". Set detailIndex (1-based) or detailName exactly as in memoryCandidates. NEVER use NEW_QUERY for this.
- OUT_OF_SCOPE: weather, politics, trivia unrelated to local businesses.

Rules:
- Thanks/farewell ("obrigado", "vlw", "ta ok obrigado", "ok valeu") are ALWAYS ANSWER — never NEW_QUERY, even when previousQuery exists.
- If the message is only acknowledgment or closing (no new place to find), use ANSWER even when phrased casually.
- When memoryCandidates is not empty and the user mentions one of those names (or "essa"/"esse" with one option), prefer DETAIL or RANK_COMPARE over NEW_QUERY.
- Examples: "me fale mais sobre Padaria X" → DETAIL with detailName; "qual tem melhor avaliação?" → RANK_COMPARE; "restaurante" with no list context → NEW_QUERY.
- Keep answers short (1-3 sentences). Leave answer empty when another intent handles the reply.`;

@Injectable()
export class LlmConversationResponderAdapter extends LlmConversationResponderPort {
  constructor(
    private readonly chatProvider: AiChatProviderPort,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async respond(input: {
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
  }): Promise<LlmConversationOutput | null> {
    if (!this.configService.get<boolean>('GUIDE_ASSISTANT_LLM_ENABLED', false)) {
      return null;
    }

    try {
      const maxOutputTokens = this.configService.get<number>(
        'GUIDE_ASSISTANT_LLM_MAX_OUTPUT_TOKENS',
        256,
      );

      return await this.chatProvider.complete({
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: JSON.stringify({
              city: input.city.name,
              message: input.message,
              previousQuery: input.previousQuery,
              recentTurnsSummary: input.recentTurnsSummary,
              memoryCandidates: input.memoryCandidates,
            }),
          },
        ],
        outputSchema: LlmConversationOutputSchema,
        maxOutputTokens,
        consumer: 'guide-assistant',
      });
    } catch {
      return null;
    }
  }
}
