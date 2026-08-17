import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import { ConversationStorePort } from '~/modules/guide-assistant/application/gateways/conversation-store.port';
import type { ConversationState } from '~/modules/guide-assistant/domain/conversation-state';

type ConversationStoreMode = 'redis' | 'memory';

type MemoryEntry = {
  state: ConversationState;
  expiresAt: number;
};

type RateLimitEntry = {
  count: number;
  expiresAt: number;
};

@Injectable()
export class RedisConversationStore
  extends ConversationStorePort
  implements OnModuleInit, OnModuleDestroy
{
  private redis: Redis | null = null;
  private readonly memoryStates = new Map<string, MemoryEntry>();
  private readonly memoryRateLimits = new Map<string, RateLimitEntry>();
  private store: ConversationStoreMode = 'redis';
  private ttlSeconds = 1800;

  constructor(private readonly configService: ConfigService) {
    super();
  }

  onModuleInit(): void {
    this.ttlSeconds = Number(
      this.configService.get<number>(
        'GUIDE_ASSISTANT_CONVERSATION_TTL_SECONDS',
        1800,
      ),
    );
    this.store = this.configService.get<ConversationStoreMode>(
      'GUIDE_ASSISTANT_CONVERSATION_STORE',
      'redis',
    );

    if (this.store === 'redis') {
      const redisUrl = this.configService.getOrThrow<string>('REDIS_URL');
      this.redis = new Redis(redisUrl, {
        maxRetriesPerRequest: 3,
        lazyConnect: true,
      });
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      await this.redis.quit();
      this.redis = null;
    }
  }

  async load(conversationId: string): Promise<ConversationState | null> {
    if (this.store === 'memory') {
      return this.loadMemory(conversationId);
    }

    const raw = await this.getRedis().get(this.conversationKey(conversationId));
    if (!raw) {
      return null;
    }

    return JSON.parse(raw) as ConversationState;
  }

  async save(state: ConversationState, ttlSeconds: number): Promise<void> {
    if (this.store === 'memory') {
      this.memoryStates.set(state.conversationId, {
        state,
        expiresAt: Date.now() + ttlSeconds * 1000,
      });
      return;
    }

    await this.getRedis().set(
      this.conversationKey(state.conversationId),
      JSON.stringify(state),
      'EX',
      ttlSeconds,
    );
  }

  async checkAndIncrementRateLimit(
    senderRef: string,
    limit: number,
    windowSeconds: number,
  ): Promise<boolean> {
    if (this.store === 'memory') {
      return this.checkRateLimitMemory(senderRef, limit, windowSeconds);
    }

    const key = this.rateLimitKey(senderRef);
    const client = this.getRedis();
    const count = await client.incr(key);

    if (count === 1) {
      await client.expire(key, windowSeconds);
    }

    return count <= limit;
  }

  private conversationKey(conversationId: string): string {
    return `assistant:conv:${conversationId}`;
  }

  private rateLimitKey(senderRef: string): string {
    return `assistant:rate:${senderRef}`;
  }

  private getRedis(): Redis {
    if (!this.redis) {
      throw new Error('Redis client is not initialized');
    }

    return this.redis;
  }

  private loadMemory(conversationId: string): ConversationState | null {
    const entry = this.memoryStates.get(conversationId);
    if (!entry) {
      return null;
    }

    if (entry.expiresAt <= Date.now()) {
      this.memoryStates.delete(conversationId);
      return null;
    }

    return entry.state;
  }

  private checkRateLimitMemory(
    senderRef: string,
    limit: number,
    windowSeconds: number,
  ): boolean {
    const now = Date.now();
    const existing = this.memoryRateLimits.get(senderRef);

    if (!existing || existing.expiresAt <= now) {
      this.memoryRateLimits.set(senderRef, {
        count: 1,
        expiresAt: now + windowSeconds * 1000,
      });
      return true;
    }

    existing.count += 1;
    return existing.count <= limit;
  }
}
