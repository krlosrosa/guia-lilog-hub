import { Injectable } from '@nestjs/common';

import { CityRepository } from '~/modules/cities/domain/city-repository.port';

/**
 * Public location of a city, as stored in `geo.cities`. It is the only trusted
 * source for building externally visible URLs — the `Host` header is attacker
 * controlled (same vector handled in task 012).
 */
export interface CityLocationDto {
  cityId: string;
  slug: string;
  hostname: string | null;
}

export type CitySummaryDto = {
  cityId: string;
  name: string;
  slug: string;
  hostname: string | null;
  isActive?: boolean;
};

export abstract class CitiesFacade {
  abstract findLocationById(cityId: string): Promise<CityLocationDto | null>;

  abstract findBySlug(slug: string): Promise<CitySummaryDto | null>;

  abstract findActiveBySlug(slug: string): Promise<CitySummaryDto | null>;
}

@Injectable()
export class CitiesFacadeImpl extends CitiesFacade {
  constructor(private readonly cityRepository: CityRepository) {
    super();
  }

  async findLocationById(cityId: string): Promise<CityLocationDto | null> {
    const city = await this.cityRepository.findById(cityId);

    if (!city) {
      return null;
    }

    return {
      cityId: city.id,
      slug: city.slug.toString(),
      hostname: city.hostname?.toString() ?? null,
    };
  }

  async findBySlug(slug: string): Promise<CitySummaryDto | null> {
    const city = await this.cityRepository.findBySlug(slug);

    if (!city) {
      return null;
    }

    return {
      cityId: city.id,
      name: city.name.toString(),
      slug: city.slug.toString(),
      hostname: city.hostname?.toString() ?? null,
      isActive: city.isActive,
    };
  }

  async findActiveBySlug(slug: string): Promise<CitySummaryDto | null> {
    const city = await this.cityRepository.findActiveBySlug(slug);

    if (!city) {
      return null;
    }

    return {
      cityId: city.id,
      name: city.name.toString(),
      slug: city.slug.toString(),
      hostname: city.hostname?.toString() ?? null,
    };
  }
}
