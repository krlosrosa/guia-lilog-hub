import type { ConversationState } from '~/modules/guide-assistant/domain/conversation-state';

export abstract class ConversationStorePort {
  abstract load(conversationId: string): Promise<ConversationState | null>;

  abstract save(state: ConversationState, ttlSeconds: number): Promise<void>;

  abstract checkAndIncrementRateLimit(
    senderRef: string,
    limit: number,
    windowSeconds: number,
  ): Promise<boolean>;
}
