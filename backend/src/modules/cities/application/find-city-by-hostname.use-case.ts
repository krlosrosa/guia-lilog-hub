import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import type { IPublicCityDto } from '~/modules/cities/domain/city.entity';
import {
  allowsLocalhostSlugFallback,
  extractSlugFromLocalhostHostname,
} from '~/modules/cities/domain/resolve-localhost-dev-slug';

export interface FindCityByHostnameInput {
  hostname: string;
}

export type FindCityByHostnameOutput =
  | { success: true; city: IPublicCityDto }
  | { success: false; reason: typeof CITY_NOT_FOUND_REASON };

@Injectable()
export class FindCityByHostnameUseCase extends AbstractUseCase<
  FindCityByHostnameInput,
  FindCityByHostnameOutput
> {
  constructor(private readonly cityRepository: CityRepository) {
    super();
  }

  async execute(
    input: FindCityByHostnameInput,
  ): Promise<FindCityByHostnameOutput> {
    const normalizedHost =
      input.hostname.split(':')[0]?.trim().toLowerCase() ?? '';
    let city = await this.cityRepository.findByHostname(normalizedHost);

    if (!city && allowsLocalhostSlugFallback()) {
      const slug = extractSlugFromLocalhostHostname(normalizedHost);
      if (slug) {
        city = await this.cityRepository.findActiveBySlug(slug);
      }
    }

    if (!city) {
      return { success: false, reason: CITY_NOT_FOUND_REASON };
    }

    return { success: true, city: city.toPublicDto() };
  }
}
