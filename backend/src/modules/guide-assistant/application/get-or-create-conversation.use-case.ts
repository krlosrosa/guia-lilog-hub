import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { ConversationStorePort } from '~/modules/guide-assistant/application/gateways/conversation-store.port';
import { AssistantConversationRepository } from '~/modules/guide-assistant/domain/assistant-conversation-repository.port';
import type { ConversationState } from '~/modules/guide-assistant/domain/conversation-state';
import {
  GUIDE_ASSISTANT_CONVERSATION_NOT_FOUND_REASON,
  type GuideAssistantFailureReason,
} from '~/modules/guide-assistant/domain/guide-assistant-reason-codes';

export type GetOrCreateConversationInput = {
  cityId: string;
  channelId: string | null;
  senderRef: string;
  conversationId?: string;
};

export type GetOrCreateConversationOutput =
  | { success: true; conversationId: string; state: ConversationState }
  | { success: false; reason: GuideAssistantFailureReason };

@Injectable()
export class GetOrCreateConversationUseCase extends AbstractUseCase<
  GetOrCreateConversationInput,
  GetOrCreateConversationOutput
> {
  constructor(
    private readonly conversationRepository: AssistantConversationRepository,
    private readonly conversationStore: ConversationStorePort,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async execute(
    input: GetOrCreateConversationInput,
  ): Promise<GetOrCreateConversationOutput> {
    const ttlSeconds = this.configService.get<number>(
      'GUIDE_ASSISTANT_CONVERSATION_TTL_SECONDS',
      1800,
    );

    if (input.conversationId) {
      const record = await this.conversationRepository.findById(
        input.conversationId,
      );

      if (!record || record.cityId !== input.cityId) {
        return {
          success: false,
          reason: GUIDE_ASSISTANT_CONVERSATION_NOT_FOUND_REASON,
        };
      }

      if (this.isExpired(record.lastActivityAt, ttlSeconds)) {
        await this.conversationRepository.expire(record.id);
        return this.createFresh(input, ttlSeconds);
      }

      const state =
        (await this.conversationStore.load(record.id)) ??
        this.emptyState(record.id, record.cityId);

      return { success: true, conversationId: record.id, state };
    }

    const active = await this.conversationRepository.findActive(
      input.channelId,
      input.senderRef,
    );

    if (active) {
      if (
        active.cityId !== input.cityId ||
        this.isExpired(active.lastActivityAt, ttlSeconds)
      ) {
        await this.conversationRepository.expire(active.id);
        return this.createFresh(input, ttlSeconds);
      }

      const state =
        (await this.conversationStore.load(active.id)) ??
        this.emptyState(active.id, active.cityId);

      return { success: true, conversationId: active.id, state };
    }

    return this.createFresh(input, ttlSeconds);
  }

  private async createFresh(
    input: GetOrCreateConversationInput,
    ttlSeconds: number,
  ): Promise<GetOrCreateConversationOutput> {
    const record = await this.conversationRepository.create({
      cityId: input.cityId,
      channelId: input.channelId,
      senderRef: input.senderRef,
    });

    const state = this.emptyState(record.id, record.cityId);
    await this.conversationStore.save(state, ttlSeconds);

    return { success: true, conversationId: record.id, state };
  }

  private emptyState(conversationId: string, cityId: string): ConversationState {
    return {
      conversationId,
      cityId,
      previousQuery: null,
      suggestedIds: [],
      suggestedCandidates: [],
      recentTurns: [],
    };
  }

  private isExpired(lastActivityAt: Date, ttlSeconds: number): boolean {
    return Date.now() - lastActivityAt.getTime() > ttlSeconds * 1000;
  }
}
