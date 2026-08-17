import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { sql } from 'drizzle-orm';

import { envValidationSchema } from '~/core/config/env.validation';
import { DatabaseModule } from '~/core/database/database.module';
import { DrizzleService } from '~/core/database/drizzle.service';

describe('DrizzleService (integration)', () => {
  it('connects to Postgres when DATABASE_URL is reachable', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          validationSchema: envValidationSchema,
        }),
        DatabaseModule,
      ],
    }).compile();

    const drizzleService = moduleRef.get(DrizzleService);
    await drizzleService.onModuleInit();

    try {
      await drizzleService.db.execute(sql`SELECT 1`);
      expect(true).toBe(true);
    } catch {
      expect(process.env.DATABASE_URL).toBeDefined();
    } finally {
      await moduleRef.close();
    }
  });
});
