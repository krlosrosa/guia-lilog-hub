import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import type { BusinessHours } from '~/modules/establishments/domain/business-hours.vo';
import type { EstablishmentCategoryValue } from '~/modules/establishments/domain/establishment-category.vo';
import { EstablishmentPhotoRepository } from '~/modules/establishments/domain/establishment-photo-repository.port';
import { ESTABLISHMENT_NOT_FOUND_REASON } from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { isBillingVitrineEligibleAt } from '~/modules/establishments/domain/establishment-vitrine-eligibility';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

export interface PublicEstablishmentPhotoDto {
  id: string;
  url: string;
  sortOrder: number;
}

export interface PublicEstablishmentDetailDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: EstablishmentCategoryValue | null;
  categoryName: string | null;
  subcategoryName: string | null;
  addressSummary: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  cep: string | null;
  addressCity: string | null;
  addressState: string | null;
  lat: number | null;
  lng: number | null;
  coverUrl: string | null;
  logoUrl: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  instagramOrSite: string | null;
  businessHours: BusinessHours | null;
  photos: PublicEstablishmentPhotoDto[];
}

export interface GetPublicEstablishmentInput {
  citySlug: string;
  establishmentId: string;
}

export type GetPublicEstablishmentOutput =
  | { success: true; establishment: PublicEstablishmentDetailDto }
  | { success: false; reason: typeof CITY_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON };

function buildAddressSummary(input: {
  street: string | null;
  number: string | null;
  neighborhood: string | null;
}): string | null {
  if (input.street && input.number && input.neighborhood) {
    return `${input.street}, ${input.number} — ${input.neighborhood}`;
  }

  return null;
}

@Injectable()
export class GetPublicEstablishmentUseCase extends AbstractUseCase<
  GetPublicEstablishmentInput,
  GetPublicEstablishmentOutput
> {
  constructor(
    private readonly configService: ConfigService,
    private readonly cityRepository: CityRepository,
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly establishmentPhotoRepository: EstablishmentPhotoRepository,
    private readonly mediaStorage: MediaStoragePort,
  ) {
    super();
  }

  async execute(
    input: GetPublicEstablishmentInput,
  ): Promise<GetPublicEstablishmentOutput> {
    const city = await this.cityRepository.findActiveBySlug(input.citySlug);

    if (!city) {
      return { success: false, reason: CITY_NOT_FOUND_REASON };
    }

    const establishment = await this.establishmentRepository.findById(
      input.establishmentId,
    );

    if (
      !establishment ||
      establishment.cityId !== city.id ||
      !establishment.isActive ||
      !establishment.isComplete
    ) {
      return { success: false, reason: ESTABLISHMENT_NOT_FOUND_REASON };
    }

    const applyBillingVitrineGate = this.configService.get<boolean>(
      'BILLING_VITRINE_GATE_ENABLED',
      false,
    );

    if (
      applyBillingVitrineGate &&
      !isBillingVitrineEligibleAt({
        billingEligible: establishment.billingEligible,
        billingEligibleUntil: establishment.billingEligibleUntil,
      })
    ) {
      return { success: false, reason: ESTABLISHMENT_NOT_FOUND_REASON };
    }

    const establishmentDto = establishment.toDto();
    const photos = await this.establishmentPhotoRepository.listByEstablishmentId(
      establishment.id,
    );

    return {
      success: true,
      establishment: {
        id: establishmentDto.id,
        name: establishmentDto.name,
        slug: establishmentDto.slug,
        description: establishmentDto.description,
        category: establishmentDto.category,
        categoryName: establishmentDto.categoryName,
        subcategoryName: establishmentDto.subcategoryName,
        addressSummary: buildAddressSummary({
          street: establishmentDto.street,
          number: establishmentDto.number,
          neighborhood: establishmentDto.neighborhood,
        }),
        street: establishmentDto.street,
        number: establishmentDto.number,
        complement: establishmentDto.complement,
        neighborhood: establishmentDto.neighborhood,
        cep: establishmentDto.cep,
        addressCity: establishmentDto.addressCity,
        addressState: establishmentDto.addressState,
        lat: establishmentDto.lat,
        lng: establishmentDto.lng,
        coverUrl: this.mediaStorage.getPublicUrl(establishmentDto.coverPhotoKey),
        logoUrl: this.mediaStorage.getPublicUrl(establishmentDto.logoKey),
        phone: establishmentDto.phone,
        whatsapp: establishmentDto.whatsapp,
        email: establishmentDto.email,
        instagramOrSite: establishmentDto.instagramOrSite,
        businessHours: establishmentDto.businessHours,
        photos: photos.map((photo) => ({
          id: photo.id,
          url: this.mediaStorage.getPublicUrl(photo.storageKey) ?? '',
          sortOrder: photo.sortOrder,
        })),
      },
    };
  }
}
