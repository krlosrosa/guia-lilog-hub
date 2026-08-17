import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AiModule } from '~/core/ai/ai.module';
import { DatabaseModule } from '~/core/database/database.module';
import { CitiesModule } from '~/modules/cities/cities.module';
import { DiscoveryModule } from '~/modules/discovery/discovery.module';
import { EstablishmentsModule } from '~/modules/establishments/establishments.module';
import { AppendConversationTurnUseCase } from '~/modules/guide-assistant/application/append-conversation-turn.use-case';
import { AssistantReplyPolishPort } from '~/modules/guide-assistant/application/gateways/assistant-reply-polish.port';
import { AssistantResponderPort } from '~/modules/guide-assistant/application/gateways/assistant-responder.port';
import { ConversationStorePort } from '~/modules/guide-assistant/application/gateways/conversation-store.port';
import { EstablishmentDetailPort } from '~/modules/guide-assistant/application/gateways/establishment-detail.port';
import { EstablishmentSearchPort } from '~/modules/guide-assistant/application/gateways/establishment-search.port';
import { LlmConversationResponderPort } from '~/modules/guide-assistant/application/gateways/llm-conversation-responder.port';
import { MessagingChannelPort } from '~/modules/guide-assistant/application/gateways/messaging-channel.port';
import { GetOrCreateConversationUseCase } from '~/modules/guide-assistant/application/get-or-create-conversation.use-case';
import { HandleIncomingMessageUseCase } from '~/modules/guide-assistant/application/handle-incoming-message.use-case';
import { ResolveCityForChannelUseCase } from '~/modules/guide-assistant/application/resolve-city-for-channel.use-case';
import { RunTestMessageUseCase } from '~/modules/guide-assistant/application/run-test-message.use-case';
import { AssistantConversationRepository } from '~/modules/guide-assistant/domain/assistant-conversation-repository.port';
import { AssistantMessageRepository } from '~/modules/guide-assistant/domain/assistant-message-repository.port';
import { MessagingChannelRepository } from '~/modules/guide-assistant/domain/messaging-channel-repository.port';
import { SenderRefHasher } from '~/modules/guide-assistant/domain/sender-ref.hasher';
import { DeterministicAssistantResponder } from '~/modules/guide-assistant/infra/deterministic-assistant-responder';
import { DiscoverySemanticSearchAdapter } from '~/modules/guide-assistant/infra/discovery-semantic-search.adapter';
import { DrizzleAssistantConversationRepository } from '~/modules/guide-assistant/infra/drizzle-assistant-conversation.repository';
import { DrizzleAssistantMessageRepository } from '~/modules/guide-assistant/infra/drizzle-assistant-message.repository';
import { DrizzleMessagingChannelRepository } from '~/modules/guide-assistant/infra/drizzle-messaging-channel.repository';
import { EstablishmentDetailAdapter } from '~/modules/guide-assistant/infra/establishment-detail.adapter';
import { GuideAssistantAdminController } from '~/modules/guide-assistant/infra/guide-assistant-admin.controller';
import { InMemoryConversationStore } from '~/modules/guide-assistant/infra/in-memory-conversation.store';
import { LlmConversationResponderAdapter } from '~/modules/guide-assistant/infra/llm-conversation-responder.adapter';
import { LlmReplyPolishAdapter } from '~/modules/guide-assistant/infra/llm-reply-polish.adapter';
import { LocalTestChannelAdapter } from '~/modules/guide-assistant/infra/local-test-channel.adapter';
import { RedisConversationStore } from '~/modules/guide-assistant/infra/redis-conversation.store';

@Module({
  imports: [DatabaseModule, DiscoveryModule, CitiesModule, EstablishmentsModule, AiModule],
  controllers: [GuideAssistantAdminController],
  providers: [
    ResolveCityForChannelUseCase,
    GetOrCreateConversationUseCase,
    AppendConversationTurnUseCase,
    HandleIncomingMessageUseCase,
    RunTestMessageUseCase,
    SenderRefHasher,
    RedisConversationStore,
    {
      provide: ConversationStorePort,
      useFactory: (
        configService: ConfigService,
        redisStore: RedisConversationStore,
      ) => {
        const store = configService.get<'redis' | 'memory'>(
          'GUIDE_ASSISTANT_CONVERSATION_STORE',
          'redis',
        );

        if (store === 'memory') {
          return new InMemoryConversationStore();
        }

        return redisStore;
      },
      inject: [ConfigService, RedisConversationStore],
    },
    {
      provide: EstablishmentSearchPort,
      useClass: DiscoverySemanticSearchAdapter,
    },
    {
      provide: AssistantResponderPort,
      useClass: DeterministicAssistantResponder,
    },
    {
      provide: EstablishmentDetailPort,
      useClass: EstablishmentDetailAdapter,
    },
    {
      provide: LlmConversationResponderPort,
      useClass: LlmConversationResponderAdapter,
    },
    {
      provide: AssistantReplyPolishPort,
      useClass: LlmReplyPolishAdapter,
    },
    {
      provide: MessagingChannelPort,
      useClass: LocalTestChannelAdapter,
    },
    {
      provide: MessagingChannelRepository,
      useClass: DrizzleMessagingChannelRepository,
    },
    {
      provide: AssistantConversationRepository,
      useClass: DrizzleAssistantConversationRepository,
    },
    {
      provide: AssistantMessageRepository,
      useClass: DrizzleAssistantMessageRepository,
    },
  ],
})
export class GuideAssistantModule {}
