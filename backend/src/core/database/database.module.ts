import { Global, Module } from '@nestjs/common';

import { DrizzleService } from '~/core/database/drizzle.service';

@Global()
@Module({
  providers: [DrizzleService],
  exports: [DrizzleService],
})
export class DatabaseModule {}
