import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { envValidationSchema } from '~/core/config/env.validation';
import { DatabaseModule } from '~/core/database/database.module';
import { DrizzleService } from '~/core/database/drizzle.service';

import { HealthModule } from './health.module';

describe('HealthController', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          validationSchema: envValidationSchema,
        }),
        DatabaseModule,
        HealthModule,
      ],
    })
      .overrideProvider(DrizzleService)
      .useValue({
        db: {
          execute: vi.fn().mockResolvedValue(undefined),
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health/live returns aggregated dependency status', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health/live')
      .expect(200);

    expect(response.body).toMatchObject({
      status: expect.stringMatching(/ok|degraded/),
      db: expect.stringMatching(/up|down/),
      redis: expect.stringMatching(/up|down/),
    });
  });
});
