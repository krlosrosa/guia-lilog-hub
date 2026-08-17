import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sql } from 'drizzle-orm';
import Redis from 'ioredis';

import { DrizzleService } from '~/core/database/drizzle.service';

export type DependencyStatus = 'up' | 'down';

export type HealthLiveResponse = {
  status: 'ok' | 'degraded';
  db: DependencyStatus;
  redis: DependencyStatus;
};

@Injectable()
export class HealthService implements OnModuleDestroy {
  private redis: Redis | null = null;

  constructor(
    private readonly drizzleService: DrizzleService,
    private readonly configService: ConfigService,
  ) {}

  async checkLive(): Promise<HealthLiveResponse> {
    const db = await this.checkDatabase();
    const redis = await this.checkRedis();
    const status = db === 'up' && redis === 'up' ? 'ok' : 'degraded';

    return { status, db, redis };
  }

  private async checkDatabase(): Promise<DependencyStatus> {
    try {
      await this.drizzleService.db.execute(sql`SELECT 1`);
      return 'up';
    } catch {
      return 'down';
    }
  }

  private async checkRedis(): Promise<DependencyStatus> {
    const redisUrl = this.configService.get<string>('REDIS_URL');
    if (!redisUrl) {
      return 'down';
    }

    try {
      if (!this.redis) {
        this.redis = new Redis(redisUrl, {
          maxRetriesPerRequest: 1,
          connectTimeout: 2_000,
          lazyConnect: true,
        });
      }
      if (this.redis.status !== 'ready') {
        await this.redis.connect();
      }
      const pong = await this.redis.ping();
      return pong === 'PONG' ? 'up' : 'down';
    } catch {
      return 'down';
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      await this.redis.quit();
      this.redis = null;
    }
  }
}
