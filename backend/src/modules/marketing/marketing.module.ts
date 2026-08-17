import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { AiModule } from '~/core/ai/ai.module';
import { DatabaseModule } from '~/core/database/database.module';
import { MarketingImageGenJobEnqueuer } from '~/core/queue/marketing-image-gen-job.enqueuer';
import {
  isQueueWorkersEnabled,
  QUEUE_NAMES,
} from '~/core/queue/queue.constants';
import { FranchiseesModule } from '~/modules/franchisees/franchisees.module';
import {
  ListAllAgentsUseCase,
  PublishAgentVersionUseCase,
  ReorderAgentsUseCase,
  ToggleAgentStatusUseCase,
  UpsertAgentUseCase,
  UpsertGlobalInstructionsUseCase,
} from '~/modules/marketing/application/admin-marketing.use-cases';
import { AnswerOnboardingQuestionUseCase } from '~/modules/marketing/application/answer-onboarding-question.use-case';
import { ConfirmAndGenerateContentUseCase } from '~/modules/marketing/application/confirm-and-generate-content.use-case';
import { DeleteCampaignUseCase } from '~/modules/marketing/application/delete-campaign.use-case';
import { DeletePostUseCase } from '~/modules/marketing/application/delete-post.use-case';
import { GetBrandProfileUseCase } from '~/modules/marketing/application/get-brand-profile.use-case';
import { GetCampaignUseCase } from '~/modules/marketing/application/get-campaign.use-case';
import { GetImageGenerationStatusUseCase } from '~/modules/marketing/application/get-image-generation-status.use-case';
import { GetOnboardingReviewUseCase } from '~/modules/marketing/application/get-onboarding-review.use-case';
import { GetOnboardingSessionUseCase } from '~/modules/marketing/application/get-onboarding-session.use-case';
import { ListCampaignsUseCase } from '~/modules/marketing/application/list-campaigns.use-case';
import { ListMarketingAgentsUseCase } from '~/modules/marketing/application/list-marketing-agents.use-case';
import { PatchOnboardingReviewUseCase } from '~/modules/marketing/application/patch-onboarding-review.use-case';
import { RefineContentUseCase } from '~/modules/marketing/application/refine-content.use-case';
import { RetryPostImageGenerationUseCase } from '~/modules/marketing/application/retry-post-image-generation.use-case';
import { SaveBrandProfileUseCase } from '~/modules/marketing/application/save-brand-profile.use-case';
import { MarketingImageGenerationService } from '~/modules/marketing/application/services/marketing-image-generation.service';
import { MarketingInterviewService } from '~/modules/marketing/application/services/marketing-interview.service';
import { MarketingQuotaService } from '~/modules/marketing/application/services/marketing-quota.service';
import { StartOnboardingSessionUseCase } from '~/modules/marketing/application/start-onboarding-session.use-case';
import {
  MarketingAgentRepository,
  MarketingAgentVersionRepository,
} from '~/modules/marketing/domain/marketing-agent-repository.port';
import { MarketingBrandProfileRepository } from '~/modules/marketing/domain/marketing-brand-profile-repository.port';
import { MarketingCampaignRepository } from '~/modules/marketing/domain/marketing-campaign-repository.port';
import { MarketingGlobalInstructionRepository } from '~/modules/marketing/domain/marketing-global-instruction-repository.port';
import { MarketingOnboardingSessionRepository } from '~/modules/marketing/domain/marketing-onboarding-session-repository.port';
import { MarketingPostImageRepository } from '~/modules/marketing/domain/marketing-post-image-repository.port';
import { MarketingPostRepository } from '~/modules/marketing/domain/marketing-post-repository.port';
import { MarketingPostVersionRepository } from '~/modules/marketing/domain/marketing-post-version-repository.port';
import { MarketingQuotaRepository } from '~/modules/marketing/domain/marketing-quota-repository.port';
import { BullMqMarketingImageGenJobEnqueuer } from '~/modules/marketing/infra/consumers/bullmq-marketing-image-gen-job.enqueuer';
import { MarketingImageGenProcessor } from '~/modules/marketing/infra/consumers/marketing-image-gen.processor';
import { SyncMarketingImageGenJobEnqueuer } from '~/modules/marketing/infra/consumers/sync-marketing-image-gen-job.enqueuer';
import { MarketingAdminController } from '~/modules/marketing/infra/marketing-admin.controller';
import { MarketingFranchiseePortalController } from '~/modules/marketing/infra/marketing-franchisee-portal.controller';
import {
  DrizzleMarketingAgentRepository,
  DrizzleMarketingAgentVersionRepository,
} from '~/modules/marketing/infra/repositories/drizzle-marketing-agent.repository';
import { DrizzleMarketingBrandProfileRepository } from '~/modules/marketing/infra/repositories/drizzle-marketing-brand-profile.repository';
import { DrizzleMarketingCampaignRepository } from '~/modules/marketing/infra/repositories/drizzle-marketing-campaign.repository';
import { DrizzleMarketingGlobalInstructionRepository } from '~/modules/marketing/infra/repositories/drizzle-marketing-global-instruction.repository';
import { DrizzleMarketingOnboardingSessionRepository } from '~/modules/marketing/infra/repositories/drizzle-marketing-onboarding-session.repository';
import { DrizzleMarketingPostImageRepository } from '~/modules/marketing/infra/repositories/drizzle-marketing-post-image.repository';
import { DrizzleMarketingPostVersionRepository } from '~/modules/marketing/infra/repositories/drizzle-marketing-post-version.repository';
import { DrizzleMarketingPostRepository } from '~/modules/marketing/infra/repositories/drizzle-marketing-post.repository';
import { DrizzleMarketingQuotaRepository } from '~/modules/marketing/infra/repositories/drizzle-marketing-quota.repository';
import { MediaModule } from '~/modules/media/media.module';

const queueWorkersEnabled = isQueueWorkersEnabled(process.env);

const queueImports = queueWorkersEnabled
  ? [
      BullModule.registerQueue({
        name: QUEUE_NAMES.MARKETING_IMAGE_GEN,
      }),
    ]
  : [];

const queueProviders = queueWorkersEnabled
  ? [MarketingImageGenProcessor, BullMqMarketingImageGenJobEnqueuer]
  : [SyncMarketingImageGenJobEnqueuer];

@Module({
  imports: [DatabaseModule, AiModule, FranchiseesModule, MediaModule, ...queueImports],
  controllers: [MarketingFranchiseePortalController, MarketingAdminController],
  providers: [
    ListMarketingAgentsUseCase,
    GetBrandProfileUseCase,
    SaveBrandProfileUseCase,
    StartOnboardingSessionUseCase,
    AnswerOnboardingQuestionUseCase,
    GetOnboardingSessionUseCase,
    GetOnboardingReviewUseCase,
    PatchOnboardingReviewUseCase,
    ConfirmAndGenerateContentUseCase,
    RefineContentUseCase,
    RetryPostImageGenerationUseCase,
    GetImageGenerationStatusUseCase,
    ListCampaignsUseCase,
    GetCampaignUseCase,
    DeleteCampaignUseCase,
    DeletePostUseCase,
    ListAllAgentsUseCase,
    UpsertAgentUseCase,
    ToggleAgentStatusUseCase,
    ReorderAgentsUseCase,
    PublishAgentVersionUseCase,
    UpsertGlobalInstructionsUseCase,
    MarketingQuotaService,
    MarketingInterviewService,
    MarketingImageGenerationService,
    ...queueProviders,
    {
      provide: MarketingImageGenJobEnqueuer,
      useExisting: queueWorkersEnabled
        ? BullMqMarketingImageGenJobEnqueuer
        : SyncMarketingImageGenJobEnqueuer,
    },
    {
      provide: MarketingAgentRepository,
      useClass: DrizzleMarketingAgentRepository,
    },
    {
      provide: MarketingAgentVersionRepository,
      useClass: DrizzleMarketingAgentVersionRepository,
    },
    {
      provide: MarketingGlobalInstructionRepository,
      useClass: DrizzleMarketingGlobalInstructionRepository,
    },
    {
      provide: MarketingBrandProfileRepository,
      useClass: DrizzleMarketingBrandProfileRepository,
    },
    {
      provide: MarketingOnboardingSessionRepository,
      useClass: DrizzleMarketingOnboardingSessionRepository,
    },
    {
      provide: MarketingCampaignRepository,
      useClass: DrizzleMarketingCampaignRepository,
    },
    {
      provide: MarketingPostRepository,
      useClass: DrizzleMarketingPostRepository,
    },
    {
      provide: MarketingPostVersionRepository,
      useClass: DrizzleMarketingPostVersionRepository,
    },
    {
      provide: MarketingPostImageRepository,
      useClass: DrizzleMarketingPostImageRepository,
    },
    {
      provide: MarketingQuotaRepository,
      useClass: DrizzleMarketingQuotaRepository,
    },
  ],
  exports: [AiModule, MarketingAgentRepository],
})
export class MarketingModule {}
