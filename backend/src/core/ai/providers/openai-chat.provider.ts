import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import type { z } from 'zod';

import { AiChatProviderPort } from '~/core/ai/ai-chat.provider.abstract';
import { AiProviderError } from '~/core/ai/ai-provider.error';
import { AiUsageLogger } from '~/core/ai/ai-usage.logger';
import {
  emptyAiResponseError,
  toAiProviderError,
} from '~/core/ai/providers/openai-http.mapper';

const OPENAI_CHAT_TIMEOUT_MS_DEFAULT = 120_000;

@Injectable()
export class OpenAiChatProvider extends AiChatProviderPort {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly usageLogger: AiUsageLogger,
  ) {
    super();
    this.client = new OpenAI({
      apiKey: this.configService.getOrThrow<string>('OPENAI_API_KEY'),
      timeout: this.configService.get<number>(
        'OPENAI_CHAT_TIMEOUT_MS',
        OPENAI_CHAT_TIMEOUT_MS_DEFAULT,
      ),
    });
    this.model = this.configService.get<string>(
      'GUIDE_ASSISTANT_LLM_MODEL',
      this.configService.get<string>('OPENAI_TEXT_MODEL', 'gpt-4.1-mini'),
    );
  }

  async complete<TSchema extends z.ZodType>(input: {
    system: string;
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
    outputSchema: TSchema;
    maxOutputTokens: number;
    consumer: string;
  }): Promise<z.infer<TSchema>> {
    try {
      const response = await this.client.chat.completions.parse({
        model: this.model,
        max_tokens: input.maxOutputTokens,
        messages: [{ role: 'system', content: input.system }, ...input.messages],
        response_format: zodResponseFormat(input.outputSchema, 'structured_output'),
      });

      const parsed = response.choices[0]?.message.parsed;
      if (!parsed) {
        throw emptyAiResponseError('OpenAI returned empty structured output');
      }

      this.usageLogger.logUsage({
        capability: 'text',
        consumer: input.consumer,
        model: this.model,
        tokens: response.usage?.total_tokens,
      });

      return parsed as z.infer<TSchema>;
    } catch (error) {
      if (error instanceof AiProviderError) {
        throw error;
      }
      throw toAiProviderError('Failed to complete chat request', error);
    }
  }
}
