import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import * as schema from '~/core/database/schema';

const POSTGIS_SEARCH_PATH =
  'identity, geo, franchise, establishment, billing, public, estabelecimento';

function createPool(databaseUrl: string): Pool {
  const pool = new Pool({ connectionString: databaseUrl });
  pool.on('connect', (client) => {
    void client.query(`SET search_path TO ${POSTGIS_SEARCH_PATH}`);
  });
  return pool;
}

@Injectable()
export class DrizzleService implements OnModuleInit, OnModuleDestroy {
  private pool!: Pool;
  private client!: NodePgDatabase<typeof schema>;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const databaseUrl = this.configService.getOrThrow<string>('DATABASE_URL');
    this.pool = createPool(databaseUrl);
    this.client = drizzle(this.pool, { schema });
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool?.end();
  }

  get db(): NodePgDatabase<typeof schema> {
    return this.client;
  }
}
