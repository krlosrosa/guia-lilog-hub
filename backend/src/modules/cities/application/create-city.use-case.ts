import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  CITY_DUPLICATE_REASON,
  CITY_HOSTNAME_DUPLICATE_REASON,
  CITY_SLUG_DUPLICATE_REASON,
} from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';
import type { ICityDto } from '~/modules/cities/domain/city.entity';

export { CITY_DUPLICATE_REASON };

export interface CreateCityInput {
  name: string;
  stateCode: string;
  slug: string;
  hostname?: string | null;
}

export type CreateCityOutput =
  | { success: true; city: ICityDto }
  | { success: false; reason: typeof CITY_DUPLICATE_REASON }
  | { success: false; reason: typeof CITY_SLUG_DUPLICATE_REASON }
  | { success: false; reason: typeof CITY_HOSTNAME_DUPLICATE_REASON };

@Injectable()
export class CreateCityUseCase extends AbstractUseCase<
  CreateCityInput,
  CreateCityOutput
> {
  constructor(private readonly cityRepository: CityRepository) {
    super();
  }

  async execute(input: CreateCityInput): Promise<CreateCityOutput> {
    const city = City.createNew({
      name: input.name,
      stateCode: input.stateCode,
      slug: input.slug,
      hostname: input.hostname,
    });

    const duplicateName = await this.cityRepository.existsByNameAndState(
      city.name.toString(),
      city.stateCode.toString(),
    );

    if (duplicateName) {
      return { success: false, reason: CITY_DUPLICATE_REASON };
    }

    const duplicateSlug = await this.cityRepository.existsBySlug(
      city.slug.toString(),
    );

    if (duplicateSlug) {
      return { success: false, reason: CITY_SLUG_DUPLICATE_REASON };
    }

    const hostname = city.hostname?.toString();
    if (hostname) {
      const duplicateHostname = await this.cityRepository.existsByHostname(
        hostname,
      );

      if (duplicateHostname) {
        return { success: false, reason: CITY_HOSTNAME_DUPLICATE_REASON };
      }
    }

    const saved = await this.cityRepository.save(city);

    return { success: true, city: saved.toDto() };
  }
}
