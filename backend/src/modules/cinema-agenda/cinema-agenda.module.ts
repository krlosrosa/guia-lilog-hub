import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AiModule } from '~/core/ai/ai.module';
import { DatabaseModule } from '~/core/database/database.module';
import { CinemaCollectionJobEnqueuer } from '~/core/queue/cinema-collection-job.enqueuer';
import {
  isQueueWorkersEnabled,
  QUEUE_NAMES,
} from '~/core/queue/queue.constants';
import { ApproveExtractionTemplateUseCase } from '~/modules/cinema-agenda/application/approve-extraction-template.use-case';
import { DeleteExtractionTemplateUseCase } from '~/modules/cinema-agenda/application/delete-extraction-template.use-case';
import { GetCollectionRunUseCase } from '~/modules/cinema-agenda/application/get-collection-run.use-case';
import { GetExtractionTemplateUseCase } from '~/modules/cinema-agenda/application/get-extraction-template.use-case';
import { GetProposedTemplateUseCase } from '~/modules/cinema-agenda/application/get-proposed-template.use-case';
import { GetPublicCinemaWeekUseCase } from '~/modules/cinema-agenda/application/get-public-cinema-week.use-case';
import { GetWeeklyAgendaUseCase } from '~/modules/cinema-agenda/application/get-weekly-agenda.use-case';
import { ListCinemasWeekOverviewUseCase } from '~/modules/cinema-agenda/application/list-cinemas-week-overview.use-case';
import { RegisterCinemaUseCase } from '~/modules/cinema-agenda/application/register-cinema.use-case';
import { RejectExtractionTemplateUseCase } from '~/modules/cinema-agenda/application/reject-extraction-template.use-case';
import { RunCinemaCollectionUseCase } from '~/modules/cinema-agenda/application/run-cinema-collection.use-case';
import { SaveWeeklyAgendaUseCase } from '~/modules/cinema-agenda/application/save-weekly-agenda.use-case';
import { CinemaCollectionQuotaService } from '~/modules/cinema-agenda/application/services/cinema-collection-quota.service';
import { PosterDownloaderService } from '~/modules/cinema-agenda/application/services/poster-downloader.service';
import { SetAgendaStatusUseCase } from '~/modules/cinema-agenda/application/set-agenda-status.use-case';
import { StartCinemaCollectionUseCase } from '~/modules/cinema-agenda/application/start-cinema-collection.use-case';
import { CinemaHtmlPrunerService } from '~/modules/cinema-agenda/domain/cinema-html-pruner.service';
import { CinemaPosterCatalogService } from '~/modules/cinema-agenda/domain/cinema-poster-catalog.service';
import { CinemaProgrammingExtractorPort } from '~/modules/cinema-agenda/domain/cinema-programming-extractor.port';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { CollectionQuotaRepository } from '~/modules/cinema-agenda/domain/collection-quota-repository.port';
import { CollectionRunRepository } from '~/modules/cinema-agenda/domain/collection-run-repository.port';
import { ExtractionTemplateInductionService } from '~/modules/cinema-agenda/domain/extraction/extraction-template-induction.service';
import { ExtractionTemplateInterpreter } from '~/modules/cinema-agenda/domain/extraction/extraction-template-interpreter';
import { ExtractionTemplateRepository } from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import { ProgrammingResultValidator } from '~/modules/cinema-agenda/domain/extraction/programming-result-validator';
import { HtmlToMarkdownService } from '~/modules/cinema-agenda/domain/html-to-markdown.service';
import { ProgrammingNormalizerService } from '~/modules/cinema-agenda/domain/programming-normalizer.service';
import { PublicCinemaReadRepository } from '~/modules/cinema-agenda/domain/public-cinema-read-repository.port';
import { SafeHtmlFetcherPort } from '~/modules/cinema-agenda/domain/safe-html-fetcher.port';
import { WeeklyAgendaRepository } from '~/modules/cinema-agenda/domain/weekly-agenda-repository.port';
import { AdaptiveSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/adaptive-safe-html-fetcher.adapter';
import { BullMqCinemaCollectionJobEnqueuer } from '~/modules/cinema-agenda/infra/bullmq-cinema-collection-job.enqueuer';
import { CinemaAgendaAdminController } from '~/modules/cinema-agenda/infra/cinema-agenda-admin.controller';
import { CinemaAgendaFranchiseeController } from '~/modules/cinema-agenda/infra/cinema-agenda-franchisee.controller';
import { CinemaAgendaPublicController } from '~/modules/cinema-agenda/infra/cinema-agenda-public.controller';
import { CinemaCollectionProcessor } from '~/modules/cinema-agenda/infra/consumers/cinema-collection.processor';
import {
  CINEMA_EXTRACTION_STRATEGIES,
  LayeredProgrammingExtractor,
} from '~/modules/cinema-agenda/infra/extraction/layered-programming-extractor';
import { LlmExtractionStrategy } from '~/modules/cinema-agenda/infra/extraction/llm-extraction.strategy';
import { EmbeddedJsonReader } from '~/modules/cinema-agenda/infra/extraction/readers/embedded-json.reader';
import { JsonLdReader } from '~/modules/cinema-agenda/infra/extraction/readers/json-ld.reader';
import { DrizzleExtractionTemplateRepository } from '~/modules/cinema-agenda/infra/extraction/repositories/drizzle-extraction-template.repository';
import { SiteAdapterExtractionStrategy } from '~/modules/cinema-agenda/infra/extraction/site-adapter-extraction.strategy';
import { AdorocinemaShowtimesClient } from '~/modules/cinema-agenda/infra/extraction/site-adapters/adorocinema-showtimes.client';
import { AdorocinemaSiteAdapter } from '~/modules/cinema-agenda/infra/extraction/site-adapters/adorocinema-site.adapter';
import { CinearaujoSiteAdapter } from '~/modules/cinema-agenda/infra/extraction/site-adapters/cinearaujo-site.adapter';
import {
  CINEMA_SITE_ADAPTERS,
  SiteAdapterRegistry,
} from '~/modules/cinema-agenda/infra/extraction/site-adapters/site-adapter.registry';
import { StructuredDataExtractionStrategy } from '~/modules/cinema-agenda/infra/extraction/structured-data-extraction.strategy';
import { TemplateExtractionStrategy } from '~/modules/cinema-agenda/infra/extraction/template-extraction.strategy';
import { PlaywrightSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/playwright-safe-html-fetcher.adapter';
import { DrizzleCinemaRepository } from '~/modules/cinema-agenda/infra/repositories/drizzle-cinema.repository';
import { DrizzleCollectionQuotaRepository } from '~/modules/cinema-agenda/infra/repositories/drizzle-collection-quota.repository';
import { DrizzleCollectionRunRepository } from '~/modules/cinema-agenda/infra/repositories/drizzle-collection-run.repository';
import { DrizzlePublicCinemaReadRepository } from '~/modules/cinema-agenda/infra/repositories/drizzle-public-cinema-read.repository';
import { DrizzleWeeklyAgendaRepository } from '~/modules/cinema-agenda/infra/repositories/drizzle-weekly-agenda.repository';
import { SyncCinemaCollectionJobEnqueuer } from '~/modules/cinema-agenda/infra/sync-cinema-collection-job.enqueuer';
import {
  CINEMA_FETCH_DEFAULT_TIMEOUT_MS,
  UndiciSafeHtmlFetcherAdapter,
} from '~/modules/cinema-agenda/infra/undici-safe-html-fetcher.adapter';
import { CitiesModule } from '~/modules/cities/cities.module';
import { DiscoveryModule } from '~/modules/discovery/discovery.module';
import { EstablishmentsModule } from '~/modules/establishments/establishments.module';
import { MediaModule } from '~/modules/media/media.module';

const queueWorkersEnabled = isQueueWorkersEnabled(process.env);

const queueImports = queueWorkersEnabled
  ? [
      BullModule.registerQueue({
        name: QUEUE_NAMES.CINEMA_COLLECTION,
      }),
    ]
  : [];

const queueProviders = queueWorkersEnabled
  ? [CinemaCollectionProcessor, BullMqCinemaCollectionJobEnqueuer]
  : [SyncCinemaCollectionJobEnqueuer];

@Module({
  imports: [
    DatabaseModule,
    AiModule,
    MediaModule,
    EstablishmentsModule,
    DiscoveryModule,
    CitiesModule,
    ...queueImports,
  ],
  controllers: [
    CinemaAgendaFranchiseeController,
    CinemaAgendaAdminController,
    CinemaAgendaPublicController,
  ],
  providers: [
    HtmlToMarkdownService,
    CinemaHtmlPrunerService,
    CinemaPosterCatalogService,
    ProgrammingNormalizerService,
    ProgrammingResultValidator,
    ExtractionTemplateInterpreter,
    ExtractionTemplateInductionService,
    GetExtractionTemplateUseCase,
    DeleteExtractionTemplateUseCase,
    ApproveExtractionTemplateUseCase,
    RejectExtractionTemplateUseCase,
    GetProposedTemplateUseCase,
    GetPublicCinemaWeekUseCase,
    CinemaCollectionQuotaService,
    PosterDownloaderService,
    ListCinemasWeekOverviewUseCase,
    RegisterCinemaUseCase,
    GetWeeklyAgendaUseCase,
    StartCinemaCollectionUseCase,
    GetCollectionRunUseCase,
    RunCinemaCollectionUseCase,
    SaveWeeklyAgendaUseCase,
    SetAgendaStatusUseCase,
    ...queueProviders,
    {
      provide: CinemaCollectionJobEnqueuer,
      useExisting: queueWorkersEnabled
        ? BullMqCinemaCollectionJobEnqueuer
        : SyncCinemaCollectionJobEnqueuer,
    },
    {
      provide: CinemaRepository,
      useClass: DrizzleCinemaRepository,
    },
    {
      provide: WeeklyAgendaRepository,
      useClass: DrizzleWeeklyAgendaRepository,
    },
    {
      provide: PublicCinemaReadRepository,
      useClass: DrizzlePublicCinemaReadRepository,
    },
    {
      provide: CollectionRunRepository,
      useClass: DrizzleCollectionRunRepository,
    },
    {
      provide: CollectionQuotaRepository,
      useClass: DrizzleCollectionQuotaRepository,
    },
    {
      provide: ExtractionTemplateRepository,
      useClass: DrizzleExtractionTemplateRepository,
    },
    {
      provide: UndiciSafeHtmlFetcherAdapter,
      useFactory: (configService: ConfigService) =>
        new UndiciSafeHtmlFetcherAdapter({
          timeoutMs: configService.get<number>(
            'CINEMA_FETCH_TIMEOUT_MS',
            CINEMA_FETCH_DEFAULT_TIMEOUT_MS,
          ),
        }),
      inject: [ConfigService],
    },
    PlaywrightSafeHtmlFetcherAdapter,
    AdorocinemaShowtimesClient,
    CinearaujoSiteAdapter,
    AdorocinemaSiteAdapter,
    SiteAdapterRegistry,
    {
      provide: CINEMA_SITE_ADAPTERS,
      useFactory: (
        cinearaujo: CinearaujoSiteAdapter,
        adorocinema: AdorocinemaSiteAdapter,
      ) => [cinearaujo, adorocinema],
      inject: [CinearaujoSiteAdapter, AdorocinemaSiteAdapter],
    },
    AdaptiveSafeHtmlFetcherAdapter,
    {
      provide: SafeHtmlFetcherPort,
      useExisting: AdaptiveSafeHtmlFetcherAdapter,
    },
    StructuredDataExtractionStrategy,
    JsonLdReader,
    EmbeddedJsonReader,
    SiteAdapterExtractionStrategy,
    TemplateExtractionStrategy,
    LlmExtractionStrategy,
    {
      provide: CINEMA_EXTRACTION_STRATEGIES,
      useFactory: (
        structured: StructuredDataExtractionStrategy,
        siteAdapter: SiteAdapterExtractionStrategy,
        template: TemplateExtractionStrategy,
        llm: LlmExtractionStrategy,
      ) => [structured, siteAdapter, template, llm],
      inject: [
        StructuredDataExtractionStrategy,
        SiteAdapterExtractionStrategy,
        TemplateExtractionStrategy,
        LlmExtractionStrategy,
      ],
    },
    LayeredProgrammingExtractor,
    {
      provide: CinemaProgrammingExtractorPort,
      useExisting: LayeredProgrammingExtractor,
    },
  ],
})
export class CinemaAgendaModule {}
