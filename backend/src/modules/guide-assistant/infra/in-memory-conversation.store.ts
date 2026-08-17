import { ConversationStorePort } from '~/modules/guide-assistant/application/gateways/conversation-store.port';
import type { ConversationState } from '~/modules/guide-assistant/domain/conversation-state';

type MemoryEntry = {
  state: ConversationState;
  expiresAt: number;
};

type RateLimitEntry = {
  count: number;
  expiresAt: number;
};

export class InMemoryConversationStore extends ConversationStorePort {
  private readonly states = new Map<string, MemoryEntry>();
  private readonly rateLimits = new Map<string, RateLimitEntry>();

  async load(conversationId: string): Promise<ConversationState | null> {
    const entry = this.states.get(conversationId);
    if (!entry) {
      return null;
    }

    if (entry.expiresAt <= Date.now()) {
      this.states.delete(conversationId);
      return null;
    }

    return entry.state;
  }

  async save(state: ConversationState, ttlSeconds: number): Promise<void> {
    this.states.set(state.conversationId, {
      state,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async checkAndIncrementRateLimit(
    senderRef: string,
    limit: number,
    windowSeconds: number,
  ): Promise<boolean> {
    const now = Date.now();
    const existing = this.rateLimits.get(senderRef);

    if (!existing || existing.expiresAt <= now) {
      this.rateLimits.set(senderRef, {
        count: 1,
        expiresAt: now + windowSeconds * 1000,
      });
      return true;
    }

    existing.count += 1;
    return existing.count <= limit;
  }
}
