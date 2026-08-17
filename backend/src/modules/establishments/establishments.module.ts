import { Module, forwardRef } from '@nestjs/common';

import { AiModule } from '~/core/ai/ai.module';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { DrizzleCityRepository } from '~/modules/cities/infra/drizzle-city.repository';
import { DiscoveryModule } from '~/modules/discovery/discovery.module';
import { EstablishmentOwnersModule } from '~/modules/establishment-owners/establishment-owners.module';
import { AddEstablishmentGalleryPhotoUseCase } from '~/modules/establishments/application/add-establishment-gallery-photo.use-case';
import { ConfirmEstablishmentCoverUseCase } from '~/modules/establishments/application/confirm-establishment-cover.use-case';
import { ConfirmEstablishmentLogoUseCase } from '~/modules/establishments/application/confirm-establishment-logo.use-case';
import { CreateEstablishmentUseCase } from '~/modules/establishments/application/create-establishment.use-case';
import {
  EstablishmentsFacade,
  EstablishmentsFacadeImpl,
} from '~/modules/establishments/application/facades/establishments.facade';
import { GetEstablishmentTaxonomyOptionsUseCase } from '~/modules/establishments/application/get-establishment-taxonomy-options.use-case';
import { GetEstablishmentUseCase } from '~/modules/establishments/application/get-establishment.use-case';
import { GetPublicEstablishmentUseCase } from '~/modules/establishments/application/get-public-establishment.use-case';
import { ListEstablishmentsUseCase } from '~/modules/establishments/application/list-establishments.use-case';
import { ListPublicEstablishmentsUseCase } from '~/modules/establishments/application/list-public-establishments.use-case';
import { PatchEstablishmentContactUseCase } from '~/modules/establishments/application/patch-establishment-contact.use-case';
import { PatchEstablishmentHoursUseCase } from '~/modules/establishments/application/patch-establishment-hours.use-case';
import { PatchEstablishmentIdentityUseCase } from '~/modules/establishments/application/patch-establishment-identity.use-case';
import { PatchEstablishmentProfileUseCase } from '~/modules/establishments/application/patch-establishment-profile.use-case';
import { PresignEstablishmentMediaUseCase } from '~/modules/establishments/application/presign-establishment-media.use-case';
import { RemoveEstablishmentGalleryPhotoUseCase } from '~/modules/establishments/application/remove-establishment-gallery-photo.use-case';
import { SuggestEstablishmentFieldUseCase } from '~/modules/establishments/application/suggest-establishment-field.use-case';
import { ToggleEstablishmentStatusUseCase } from '~/modules/establishments/application/toggle-establishment-status.use-case';
import { EstablishmentPhotoRepository } from '~/modules/establishments/domain/establishment-photo-repository.port';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import {
  CITY_CONTEXT_REQUEST_KEY,
  CityContextGuard,
} from '~/modules/establishments/infra/city-context.guard';
import { DrizzleEstablishmentPhotoRepository } from '~/modules/establishments/infra/drizzle-establishment-photo.repository';
import { DrizzleEstablishmentRepository } from '~/modules/establishments/infra/drizzle-establishment.repository';
import { EstablishmentsPublicController } from '~/modules/establishments/infra/establishments-public.controller';
import { EstablishmentsController } from '~/modules/establishments/infra/establishments.controller';
import { MediaUploadController } from '~/modules/establishments/infra/media-upload.controller';
import { MediaModule } from '~/modules/media/media.module';

export { CITY_CONTEXT_REQUEST_KEY };

@Module({
  imports: [AiModule, EstablishmentOwnersModule, MediaModule, forwardRef(() => DiscoveryModule)],
  controllers: [
    EstablishmentsController,
    EstablishmentsPublicController,
    MediaUploadController,
  ],
  providers: [
    CreateEstablishmentUseCase,
    ListEstablishmentsUseCase,
    GetPublicEstablishmentUseCase,
    ListPublicEstablishmentsUseCase,
    GetEstablishmentUseCase,
    GetEstablishmentTaxonomyOptionsUseCase,
    PatchEstablishmentIdentityUseCase,
    PatchEstablishmentProfileUseCase,
    PatchEstablishmentHoursUseCase,
    PatchEstablishmentContactUseCase,
    ToggleEstablishmentStatusUseCase,
    PresignEstablishmentMediaUseCase,
    ConfirmEstablishmentCoverUseCase,
    ConfirmEstablishmentLogoUseCase,
    AddEstablishmentGalleryPhotoUseCase,
    RemoveEstablishmentGalleryPhotoUseCase,
    SuggestEstablishmentFieldUseCase,
    CityContextGuard,
    {
      provide: EstablishmentsFacade,
      useClass: EstablishmentsFacadeImpl,
    },
    {
      provide: EstablishmentRepository,
      useClass: DrizzleEstablishmentRepository,
    },
    {
      provide: EstablishmentPhotoRepository,
      useClass: DrizzleEstablishmentPhotoRepository,
    },
    {
      provide: CityRepository,
      useClass: DrizzleCityRepository,
    },
  ],
  exports: [
    CreateEstablishmentUseCase,
    ListEstablishmentsUseCase,
    GetEstablishmentUseCase,
    PatchEstablishmentIdentityUseCase,
    PatchEstablishmentProfileUseCase,
    PatchEstablishmentHoursUseCase,
    PatchEstablishmentContactUseCase,
    ToggleEstablishmentStatusUseCase,
    PresignEstablishmentMediaUseCase,
    ConfirmEstablishmentCoverUseCase,
    ConfirmEstablishmentLogoUseCase,
    AddEstablishmentGalleryPhotoUseCase,
    RemoveEstablishmentGalleryPhotoUseCase,
    CityContextGuard,
    EstablishmentsFacade,
    EstablishmentRepository,
    EstablishmentPhotoRepository,
    CityRepository,
  ],
})
export class EstablishmentsModule {}
