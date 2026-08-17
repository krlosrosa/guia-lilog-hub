import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AiChatProviderPort } from '~/core/ai/ai-chat.provider.abstract';
import { AiEmbeddingProviderPort } from '~/core/ai/ai-embedding.provider.abstract';
import { AiImageProviderPort } from '~/core/ai/ai-image.provider.abstract';
import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { AiUsageLogger } from '~/core/ai/ai-usage.logger';
import { HiggsfieldImageProvider } from '~/core/ai/providers/higgsfield-image.provider';
import { OpenAiChatProvider } from '~/core/ai/providers/openai-chat.provider';
import { OpenAiEmbeddingProvider } from '~/core/ai/providers/openai-embedding.provider';
import { OpenAiImageProvider } from '~/core/ai/providers/openai-image.provider';
import { OpenAiTextProvider } from '~/core/ai/providers/openai-text.provider';

@Module({
  providers: [
    AiUsageLogger,
    OpenAiTextProvider,
    OpenAiChatProvider,
    OpenAiImageProvider,
    OpenAiEmbeddingProvider,
    HiggsfieldImageProvider,
    {
      provide: AiChatProviderPort,
      useExisting: OpenAiChatProvider,
    },
    {
      provide: AiTextProviderPort,
      useExisting: OpenAiTextProvider,
    },
    {
      provide: AiEmbeddingProviderPort,
      useExisting: OpenAiEmbeddingProvider,
    },
    {
      provide: AiImageProviderPort,
      useFactory: (
        configService: ConfigService,
        openAiImageProvider: OpenAiImageProvider,
        higgsfieldImageProvider: HiggsfieldImageProvider,
      ) => {
        const imageProvider = configService.get<string>(
          'IMAGE_PROVIDER',
          'higgsfield',
        );

        return imageProvider === 'openai'
          ? openAiImageProvider
          : higgsfieldImageProvider;
      },
      inject: [ConfigService, OpenAiImageProvider, HiggsfieldImageProvider],
    },
  ],
  exports: [
    AiTextProviderPort,
    AiChatProviderPort,
    AiImageProviderPort,
    AiEmbeddingProviderPort,
    AiUsageLogger,
  ],
})
export class AiModule {}
