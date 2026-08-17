import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  buildPaginatedResult,
  normalizePagination,
  type PaginatedResult,
} from '~/common/pagination/pagination';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import type { EstablishmentCategoryValue } from '~/modules/establishments/domain/establishment-category.vo';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

export interface PublicEstablishmentDto {
  id: string;
  name: string;
  slug: string;
  category: EstablishmentCategoryValue | null;
  addressSummary: string | null;
  coverUrl: string | null;
}

export interface ListPublicEstablishmentsInput {
  citySlug: string;
  page?: number;
  limit?: number;
}

export type ListPublicEstablishmentsOutput =
  | { success: true; result: PaginatedResult<PublicEstablishmentDto> }
  | { success: false; reason: typeof CITY_NOT_FOUND_REASON };

@Injectable()
export class ListPublicEstablishmentsUseCase extends AbstractUseCase<
  ListPublicEstablishmentsInput,
  ListPublicEstablishmentsOutput
> {
  constructor(
    private readonly configService: ConfigService,
    private readonly cityRepository: CityRepository,
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly mediaStorage: MediaStoragePort,
  ) {
    super();
  }

  async execute(
    input: ListPublicEstablishmentsInput,
  ): Promise<ListPublicEstablishmentsOutput> {
    const city = await this.cityRepository.findActiveBySlug(input.citySlug);

    if (!city) {
      return { success: false, reason: CITY_NOT_FOUND_REASON };
    }

    const { page, limit } = normalizePagination(input.page, input.limit);
    const applyBillingVitrineGate = this.configService.get<boolean>(
      'BILLING_VITRINE_GATE_ENABLED',
      false,
    );

    const { items, total } =
      await this.establishmentRepository.listPublicByCity({
        cityId: city.id,
        page,
        limit,
        applyBillingVitrineGate,
      });

    const data = items.map((item) => ({
      id: item.id,
      name: item.name,
      slug: item.slug,
      category: item.category,
      addressSummary: item.addressSummary,
      coverUrl: this.mediaStorage.getPublicUrl(item.coverPhotoKey),
    }));

    return {
      success: true,
      result: buildPaginatedResult(data, total, page, limit),
    };
  }
}
