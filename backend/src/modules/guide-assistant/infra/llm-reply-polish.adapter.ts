import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';

import { AiChatProviderPort } from '~/core/ai/ai-chat.provider.abstract';
import {
  AssistantReplyPolishPort,
  type ReplyPolishKind,
} from '~/modules/guide-assistant/application/gateways/assistant-reply-polish.port';

const ReplyPolishOutputSchema = z.object({
  text: z.string().min(1),
});

const SYSTEM_PROMPT = `You rewrite guide assistant replies in natural Brazilian Portuguese.
Use a friendly informal tone with "você". No emojis.
Never invent establishments, ratings, phone numbers, addresses, or categories.
Keep the same factual content as the base text (query, city, category names, URLs, numbered lists).
Return only the rewritten message.`;

@Injectable()
export class LlmReplyPolishAdapter extends AssistantReplyPolishPort {
  constructor(
    private readonly chatProvider: AiChatProviderPort,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async polish(input: {
    kind: ReplyPolishKind;
    baseText: string;
    city: { name: string };
    query: string | null;
    candidateNames: string[];
  }): Promise<string | null> {
    if (
      !this.configService.get<boolean>('GUIDE_ASSISTANT_REPLY_POLISH_ENABLED', false)
    ) {
      return null;
    }

    try {
      const maxOutputTokens = this.configService.get<number>(
        'GUIDE_ASSISTANT_REPLY_POLISH_MAX_OUTPUT_TOKENS',
        160,
      );

      const result = await this.chatProvider.complete({
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: JSON.stringify({
              kind: input.kind,
              city: input.city.name,
              query: input.query,
              candidateNames: input.candidateNames,
              baseText: input.baseText,
            }),
          },
        ],
        outputSchema: ReplyPolishOutputSchema,
        maxOutputTokens,
        consumer: 'guide-assistant-reply-polish',
      });

      return result.text.trim() || null;
    } catch {
      return null;
    }
  }
}
