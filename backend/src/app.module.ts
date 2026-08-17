import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';

import { AiModule } from '~/core/ai/ai.module';
import { envValidationSchema } from '~/core/config/env.validation';
import { DatabaseModule } from '~/core/database/database.module';
import { AppThrottlerGuard } from '~/core/guards/app-throttler.guard';
import { JwtAuthGuard } from '~/core/guards/jwt-auth.guard';
import { RolesGuard } from '~/core/guards/roles.guard';
import { HealthModule } from '~/core/health/health.module';
import { QueueModule } from '~/core/queue/queue.module';
import { AuthModule } from '~/modules/auth/auth.module';
import { BillingModule } from '~/modules/billing/billing.module';
import { CinemaAgendaModule } from '~/modules/cinema-agenda/cinema-agenda.module';
import { CitiesModule } from '~/modules/cities/cities.module';
import { DiscoveryModule } from '~/modules/discovery/discovery.module';
import { EstablishmentOwnersModule } from '~/modules/establishment-owners/establishment-owners.module';
import { EstablishmentsModule } from '~/modules/establishments/establishments.module';
import { FranchiseesModule } from '~/modules/franchisees/franchisees.module';
import { GuideAssistantModule } from '~/modules/guide-assistant/guide-assistant.module';
import { MarketingModule } from '~/modules/marketing/marketing.module';
import { MediaModule } from '~/modules/media/media.module';
import { ReviewsModule } from '~/modules/reviews/reviews.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
      envFilePath: ['.env.local', '.env'],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 60,
      },
    ]),
    DatabaseModule,
    AiModule,
    QueueModule.register(),
    HealthModule,
    AuthModule,
    CitiesModule,
    EstablishmentOwnersModule,
    EstablishmentsModule,
    FranchiseesModule,
    BillingModule,
    MarketingModule,
    MediaModule,
    ReviewsModule,
    DiscoveryModule,
    GuideAssistantModule,
    CinemaAgendaModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AppThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
