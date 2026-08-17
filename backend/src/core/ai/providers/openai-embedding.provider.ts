import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

import { AiEmbeddingProviderPort, type EmbeddedVector } from '~/core/ai/ai-embedding.provider.abstract';
import { AiUsageLogger } from '~/core/ai/ai-usage.logger';
import { toAiProviderError } from '~/core/ai/providers/openai-http.mapper';

const OPENAI_EMBEDDING_BATCH_SIZE = 2048;
const OPENAI_MAX_INPUT_TOKENS = 8191;
const OPENAI_TIMEOUT_MS = 60_000;
const OPENAI_MAX_RETRIES = 2;
const OPENAI_RETRY_BASE_DELAY_MS = 500;

@Injectable()
export class OpenAiEmbeddingProvider extends AiEmbeddingProviderPort {
  private readonly logger = new Logger(OpenAiEmbeddingProvider.name);
  private readonly client: OpenAI;
  readonly model: string;
  readonly dimensions: number;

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
      'OPENAI_EMBEDDING_MODEL',
      'text-embedding-3-small',
    );
    this.dimensions = this.configService.get<number>('EMBEDDING_DIMENSIONS', 1536);
  }

  async embed(inputs: string[]): Promise<EmbeddedVector[]> {
    if (inputs.length === 0) {
      return [];
    }

    const results: EmbeddedVector[] = [];

    for (let offset = 0; offset < inputs.length; offset += OPENAI_EMBEDDING_BATCH_SIZE) {
      const batch = inputs
        .slice(offset, offset + OPENAI_EMBEDDING_BATCH_SIZE)
        .map((text) => this.truncateIfNeeded(text));

      const response = await this.createEmbeddingsWithRetry(batch);

      const tokensPerItem =
        response.usage?.total_tokens != null
          ? Math.ceil(response.usage.total_tokens / batch.length)
          : undefined;

      for (const item of response.data) {
        results.push({
          vector: item.embedding,
          tokens: tokensPerItem ?? 0,
        });
      }

      this.usageLogger.logUsage({
        capability: 'embedding',
        consumer: 'openai-embedding',
        model: this.model,
        tokens: response.usage?.total_tokens,
      });
    }

    return results;
  }

  private truncateIfNeeded(text: string): string {
    if (text.length <= OPENAI_MAX_INPUT_TOKENS * 4) {
      return text;
    }

    const truncated = text.slice(0, OPENAI_MAX_INPUT_TOKENS * 4);
    this.logger.warn('Embedding input truncated to fit token limit');
    return truncated;
  }

  private async createEmbeddingsWithRetry(batch: string[]) {
    let lastError: unknown;

    for (let attempt = 1; attempt <= OPENAI_MAX_RETRIES; attempt += 1) {
      try {
        return await this.client.embeddings.create({
          model: this.model,
          input: batch,
          dimensions: this.dimensions,
        });
      } catch (error) {
        lastError = error;
        if (attempt < OPENAI_MAX_RETRIES) {
          await this.delay(OPENAI_RETRY_BASE_DELAY_MS * attempt);
        }
      }
    }

    throw toAiProviderError('Failed to generate embeddings', lastError);
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }
}
