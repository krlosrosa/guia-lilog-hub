import { Test } from '@nestjs/testing';

import { DrizzleService } from '~/core/database/drizzle.service';

import { AppModule } from './app.module';

describe('AppModule', () => {
  it('compiles the root module', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DrizzleService)
      .useValue({
        db: {},
        onModuleInit: async () => undefined,
        onModuleDestroy: async () => undefined,
      })
      .compile();

    expect(moduleRef).toBeDefined();
  });
});
