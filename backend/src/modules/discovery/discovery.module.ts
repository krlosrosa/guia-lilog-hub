import { BullModule } from '@nestjs/bullmq';
import { Module, forwardRef } from '@nestjs/common';

import { AiModule } from '~/core/ai/ai.module';
import { DatabaseModule } from '~/core/database/database.module';
import {
  isQueueWorkersEnabled,
  QUEUE_NAMES,
} from '~/core/queue/queue.constants';
import { SemanticIndexJobEnqueuer } from '~/core/queue/semantic-index-job.enqueuer';
import { BackfillSemanticIndexUseCase } from '~/modules/discovery/application/backfill-semantic-index.use-case';
import { GetCityCurationEstablishmentUseCase } from '~/modules/discovery/application/city-curation/get-city-curation-establishment.use-case';
import { ListCityCurationEstablishmentsUseCase } from '~/modules/discovery/application/city-curation/list-city-curation-establishments.use-case';
import { UpdateCityCurationEstablishmentUseCase } from '~/modules/discovery/application/city-curation/update-city-curation-establishment.use-case';
import { CreateCityTaxonomyAttributeUseCase } from '~/modules/discovery/application/city-taxonomy/create-city-taxonomy-attribute.use-case';
import { CreateCityTaxonomyCategoryUseCase } from '~/modules/discovery/application/city-taxonomy/create-city-taxonomy-category.use-case';
import { CreateCityTaxonomySynonymUseCase } from '~/modules/discovery/application/city-taxonomy/create-city-taxonomy-synonym.use-case';
import { DeleteCityTaxonomyAttributeUseCase } from '~/modules/discovery/application/city-taxonomy/delete-city-taxonomy-attribute.use-case';
import { DeleteCityTaxonomyCategoryUseCase } from '~/modules/discovery/application/city-taxonomy/delete-city-taxonomy-category.use-case';
import { DeleteCityTaxonomySynonymUseCase } from '~/modules/discovery/application/city-taxonomy/delete-city-taxonomy-synonym.use-case';
import { GetCityTaxonomyOverviewUseCase } from '~/modules/discovery/application/city-taxonomy/get-city-taxonomy-overview.use-case';
import { ListCityTaxonomyAttributesUseCase } from '~/modules/discovery/application/city-taxonomy/list-city-taxonomy-attributes.use-case';
import { ListCityTaxonomyCategoriesUseCase } from '~/modules/discovery/application/city-taxonomy/list-city-taxonomy-categories.use-case';
import { ListCityTaxonomySynonymsUseCase } from '~/modules/discovery/application/city-taxonomy/list-city-taxonomy-synonyms.use-case';
import { SetCityTaxonomyAttributeActivationUseCase } from '~/modules/discovery/application/city-taxonomy/set-city-taxonomy-attribute-activation.use-case';
import { SetCityTaxonomyAttributeCategoriesUseCase } from '~/modules/discovery/application/city-taxonomy/set-city-taxonomy-attribute-categories.use-case';
import { SetCityTaxonomyCategoryActivationUseCase } from '~/modules/discovery/application/city-taxonomy/set-city-taxonomy-category-activation.use-case';
import { ToggleCityTaxonomyAttributeStatusUseCase } from '~/modules/discovery/application/city-taxonomy/toggle-city-taxonomy-attribute-status.use-case';
import { ToggleCityTaxonomyCategoryStatusUseCase } from '~/modules/discovery/application/city-taxonomy/toggle-city-taxonomy-category-status.use-case';
import { UpdateCityTaxonomyAttributeUseCase } from '~/modules/discovery/application/city-taxonomy/update-city-taxonomy-attribute.use-case';
import { UpdateCityTaxonomyCategoryUseCase } from '~/modules/discovery/application/city-taxonomy/update-city-taxonomy-category.use-case';
import { CreateTaxonomyAttributeUseCase } from '~/modules/discovery/application/create-taxonomy-attribute.use-case';
import { CreateTaxonomyCategoryUseCase } from '~/modules/discovery/application/create-taxonomy-category.use-case';
import { CreateTaxonomySynonymUseCase } from '~/modules/discovery/application/create-taxonomy-synonym.use-case';
import { DeleteTaxonomyCategoryUseCase } from '~/modules/discovery/application/delete-taxonomy-category.use-case';
import { DeleteTaxonomySynonymUseCase } from '~/modules/discovery/application/delete-taxonomy-synonym.use-case';
import { EnrichEstablishmentProfileUseCase } from '~/modules/discovery/application/enrich-establishment-profile.use-case';
import {
  DiscoverySearchFacade,
  DiscoverySearchFacadeImpl,
} from '~/modules/discovery/application/facades/discovery-search.facade';
import {
  EstablishmentTaxonomyFacade,
  EstablishmentTaxonomyFacadeImpl,
} from '~/modules/discovery/application/facades/establishment-taxonomy.facade';
import { GetCurationDetailUseCase } from '~/modules/discovery/application/get-curation-detail.use-case';
import { GetIndexStatusUseCase } from '~/modules/discovery/application/get-index-status.use-case';
import { IndexEstablishmentUseCase } from '~/modules/discovery/application/index-establishment.use-case';
import { ListCurationEstablishmentsUseCase } from '~/modules/discovery/application/list-curation-establishments.use-case';
import { ListTaxonomyAttributesUseCase } from '~/modules/discovery/application/list-taxonomy-attributes.use-case';
import { ListTaxonomyCategoriesUseCase } from '~/modules/discovery/application/list-taxonomy-categories.use-case';
import { ListTaxonomySynonymsUseCase } from '~/modules/discovery/application/list-taxonomy-synonyms.use-case';
import { SaveCurationCorrectionUseCase } from '~/modules/discovery/application/save-curation-correction.use-case';
import { SearchEstablishmentsUseCase } from '~/modules/discovery/application/search-establishments.use-case';
import { SemanticIndexTriggerService } from '~/modules/discovery/application/semantic-index-trigger.service';
import { SetAttributeCategoriesUseCase } from '~/modules/discovery/application/set-attribute-categories.use-case';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import { ToggleTaxonomyAttributeStatusUseCase } from '~/modules/discovery/application/toggle-taxonomy-attribute-status.use-case';
import { ToggleTaxonomyCategoryStatusUseCase } from '~/modules/discovery/application/toggle-taxonomy-category-status.use-case';
import { UpdateTaxonomyAttributeUseCase } from '~/modules/discovery/application/update-taxonomy-attribute.use-case';
import { UpdateTaxonomyCategoryUseCase } from '~/modules/discovery/application/update-taxonomy-category.use-case';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CityTaxonomyScopeService } from '~/modules/discovery/domain/city-taxonomy-scope.service';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';
import { SemanticTextService } from '~/modules/discovery/domain/semantic-text.service';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import { TaxonomyHierarchyService } from '~/modules/discovery/domain/taxonomy-hierarchy.service';
import { TaxonomyRepository } from '~/modules/discovery/domain/taxonomy-repository.port';
import { AdminCityTaxonomyController } from '~/modules/discovery/infra/admin-city-taxonomy.controller';
import { BullMqSemanticIndexJobEnqueuer } from '~/modules/discovery/infra/consumers/bullmq-semantic-index-job.enqueuer';
import { SemanticIndexProcessor } from '~/modules/discovery/infra/consumers/semantic-index.processor';
import { SyncSemanticIndexJobEnqueuer } from '~/modules/discovery/infra/consumers/sync-semantic-index-job.enqueuer';
import { CurationAdminController } from '~/modules/discovery/infra/curation-admin.controller';
import { DiscoveryAdminController } from '~/modules/discovery/infra/discovery-admin.controller';
import { DrizzleCityTaxonomyRepository } from '~/modules/discovery/infra/drizzle-city-taxonomy.repository';
import { DrizzleCurationRepository } from '~/modules/discovery/infra/drizzle-curation.repository';
import { DrizzleSemanticIndexRepository } from '~/modules/discovery/infra/drizzle-semantic-index.repository';
import { DrizzleTaxonomyAdminRepository } from '~/modules/discovery/infra/drizzle-taxonomy-admin.repository';
import { DrizzleTaxonomyRepository } from '~/modules/discovery/infra/drizzle-taxonomy.repository';
import { FranchiseeCityScopeAdapter } from '~/modules/discovery/infra/franchisee-city-scope.adapter';
import { FranchiseeCurationController } from '~/modules/discovery/infra/franchisee-curation.controller';
import { FranchiseeTaxonomyController } from '~/modules/discovery/infra/franchisee-taxonomy.controller';
import { TaxonomyAdminController } from '~/modules/discovery/infra/taxonomy-admin.controller';
import { FranchiseesModule } from '~/modules/franchisees/franchisees.module';

const queueWorkersEnabled = isQueueWorkersEnabled(process.env);

const queueImports = queueWorkersEnabled
  ? [
      BullModule.registerQueue({
        name: QUEUE_NAMES.SEMANTIC_INDEX,
      }),
    ]
  : [];

const queueProviders = queueWorkersEnabled
  ? [SemanticIndexProcessor, BullMqSemanticIndexJobEnqueuer]
  : [SyncSemanticIndexJobEnqueuer];

@Module({
  imports: [DatabaseModule, AiModule, forwardRef(() => FranchiseesModule), ...queueImports],
  controllers: [
    DiscoveryAdminController,
    TaxonomyAdminController,
    CurationAdminController,
    FranchiseeCurationController,
    FranchiseeTaxonomyController,
    AdminCityTaxonomyController,
  ],
  providers: [
    SemanticTextService,
    CityTaxonomyScopeService,
    TaxonomyHierarchyService,
    TaxonomyInvalidationService,
    EstablishmentTaxonomyFacadeImpl,
    DiscoverySearchFacadeImpl,
    EnrichEstablishmentProfileUseCase,
    IndexEstablishmentUseCase,
    BackfillSemanticIndexUseCase,
    GetIndexStatusUseCase,
    SearchEstablishmentsUseCase,
    SemanticIndexTriggerService,
    ListTaxonomyCategoriesUseCase,
    CreateTaxonomyCategoryUseCase,
    UpdateTaxonomyCategoryUseCase,
    ToggleTaxonomyCategoryStatusUseCase,
    DeleteTaxonomyCategoryUseCase,
    ListTaxonomyAttributesUseCase,
    CreateTaxonomyAttributeUseCase,
    UpdateTaxonomyAttributeUseCase,
    ToggleTaxonomyAttributeStatusUseCase,
    SetAttributeCategoriesUseCase,
    ListTaxonomySynonymsUseCase,
    CreateTaxonomySynonymUseCase,
    DeleteTaxonomySynonymUseCase,
    ListCurationEstablishmentsUseCase,
    GetCurationDetailUseCase,
    SaveCurationCorrectionUseCase,
    ListCityCurationEstablishmentsUseCase,
    GetCityCurationEstablishmentUseCase,
    UpdateCityCurationEstablishmentUseCase,
    ListCityTaxonomyCategoriesUseCase,
    GetCityTaxonomyOverviewUseCase,
    CreateCityTaxonomyCategoryUseCase,
    UpdateCityTaxonomyCategoryUseCase,
    ToggleCityTaxonomyCategoryStatusUseCase,
    DeleteCityTaxonomyCategoryUseCase,
    SetCityTaxonomyCategoryActivationUseCase,
    ListCityTaxonomyAttributesUseCase,
    CreateCityTaxonomyAttributeUseCase,
    UpdateCityTaxonomyAttributeUseCase,
    ToggleCityTaxonomyAttributeStatusUseCase,
    DeleteCityTaxonomyAttributeUseCase,
    SetCityTaxonomyAttributeActivationUseCase,
    SetCityTaxonomyAttributeCategoriesUseCase,
    ListCityTaxonomySynonymsUseCase,
    CreateCityTaxonomySynonymUseCase,
    DeleteCityTaxonomySynonymUseCase,
    ...queueProviders,
    {
      provide: SemanticIndexJobEnqueuer,
      useExisting: queueWorkersEnabled
        ? BullMqSemanticIndexJobEnqueuer
        : SyncSemanticIndexJobEnqueuer,
    },
    {
      provide: SemanticIndexRepository,
      useClass: DrizzleSemanticIndexRepository,
    },
    {
      provide: TaxonomyRepository,
      useClass: DrizzleTaxonomyRepository,
    },
    {
      provide: TaxonomyAdminRepository,
      useClass: DrizzleTaxonomyAdminRepository,
    },
    {
      provide: CurationRepository,
      useClass: DrizzleCurationRepository,
    },
    {
      provide: CityScopePort,
      useClass: FranchiseeCityScopeAdapter,
    },
    {
      provide: CityTaxonomyRepository,
      useClass: DrizzleCityTaxonomyRepository,
    },
    {
      provide: EstablishmentTaxonomyFacade,
      useClass: EstablishmentTaxonomyFacadeImpl,
    },
    {
      provide: DiscoverySearchFacade,
      useClass: DiscoverySearchFacadeImpl,
    },
  ],
  exports: [
    SemanticIndexTriggerService,
    TaxonomyRepository,
    EstablishmentTaxonomyFacade,
    DiscoverySearchFacade,
    CityScopePort,
  ],
})
export class DiscoveryModule {}
