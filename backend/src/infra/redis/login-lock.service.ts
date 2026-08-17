import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

type LoginLockStore = 'redis' | 'memory';

@Injectable()
export class LoginLockService implements OnModuleInit, OnModuleDestroy {
  private redis: Redis | null = null;
  private readonly memoryFailures = new Map<string, { count: number; expiresAt: number }>();
  private maxFailures = 5;
  private lockTtlSeconds = 900;
  private store: LoginLockStore = 'redis';

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    this.maxFailures = Number(
      this.configService.get<number>('LOGIN_MAX_FAILURES', 5),
    );
    if (Number.isNaN(this.maxFailures) || this.maxFailures < 1) {
      this.maxFailures = 5;
    }
    this.lockTtlSeconds = Number(
      this.configService.get<number>('LOGIN_LOCK_TTL_SECONDS', 900),
    );
    this.store = this.configService.get<LoginLockStore>(
      'LOGIN_LOCK_STORE',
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

  private failureKey(email: string): string {
    return `login:fail:${email}`;
  }

  async isLocked(email: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    const count = await this.getFailureCount(normalized);
    return count >= this.maxFailures;
  }

  async recordFailure(email: string): Promise<void> {
    const normalized = email.trim().toLowerCase();
    if (this.store === 'memory') {
      this.recordFailureMemory(normalized);
      return;
    }

    const key = this.failureKey(normalized);
    const client = this.getRedis();
    const count = await client.incr(key);
    if (count === 1) {
      await client.expire(key, this.lockTtlSeconds);
    }
  }

  async clearFailures(email: string): Promise<void> {
    const normalized = email.trim().toLowerCase();
    if (this.store === 'memory') {
      this.memoryFailures.delete(normalized);
      return;
    }

    const key = this.failureKey(normalized);
    await this.getRedis().del(key);
  }

  private async getFailureCount(email: string): Promise<number> {
    if (this.store === 'memory') {
      return this.getFailureCountMemory(email);
    }

    const raw = await this.getRedis().get(this.failureKey(email));
    if (!raw) {
      return 0;
    }
    const parsed = Number.parseInt(raw, 10);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  private getRedis(): Redis {
    if (!this.redis) {
      throw new Error('Redis client is not initialized');
    }
    return this.redis;
  }

  private recordFailureMemory(email: string): void {
    const now = Date.now();
    const existing = this.memoryFailures.get(email);
    if (!existing || existing.expiresAt <= now) {
      this.memoryFailures.set(email, {
        count: 1,
        expiresAt: now + this.lockTtlSeconds * 1000,
      });
      return;
    }

    existing.count += 1;
  }

  private getFailureCountMemory(email: string): number {
    const now = Date.now();
    const existing = this.memoryFailures.get(email);
    if (!existing || existing.expiresAt <= now) {
      this.memoryFailures.delete(email);
      return 0;
    }
    return existing.count;
  }
}
