import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import type { z } from 'zod';

import { AiProviderError } from '~/core/ai/ai-provider.error';
import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { AiUsageLogger } from '~/core/ai/ai-usage.logger';
import {
  emptyAiResponseError,
  toAiProviderError,
} from '~/core/ai/providers/openai-http.mapper';

const OPENAI_TIMEOUT_MS = 60_000;

@Injectable()
export class OpenAiTextProvider extends AiTextProviderPort {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly usageLogger: AiUsageLogger,
  ) {
    super();
    this.client = new OpenAI({
      apiKey: this.configService.getOrThrow<string>('OPENAI_API_KEY'),
      timeout: OPENAI_TIMEOUT_MS,
    });
    this.model = this.configService.get<string>(
      'OPENAI_TEXT_MODEL',
      'gpt-4.1-mini',
    );
  }

  async generate<TSchema extends z.ZodType>(input: {
    systemPrompt: string;
    briefing: Array<{ slot: string; question: string; value: string }>;
    directInstruction: string | null;
    outputSchema: TSchema;
  }): Promise<z.infer<TSchema>> {
    try {
      const response = await this.client.chat.completions.parse({
        model: this.model,
        messages: [
          { role: 'system', content: input.systemPrompt },
          {
            role: 'user',
            content: JSON.stringify({
              briefing: input.briefing,
              directInstruction: input.directInstruction,
            }),
          },
        ],
        response_format: zodResponseFormat(input.outputSchema, 'structured_output'),
      });

      const parsed = response.choices[0]?.message.parsed;
      if (!parsed) {
        throw emptyAiResponseError('OpenAI returned empty structured output');
      }

      this.usageLogger.logUsage({
        capability: 'text',
        consumer: 'openai-text',
        model: this.model,
        tokens: response.usage?.total_tokens,
      });

      return parsed as z.infer<TSchema>;
    } catch (error) {
      if (error instanceof AiProviderError) {
        throw error;
      }
      throw toAiProviderError('Failed to generate structured content', error);
    }
  }
}
