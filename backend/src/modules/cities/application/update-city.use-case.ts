import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  CITY_DUPLICATE_REASON,
  CITY_HOSTNAME_DUPLICATE_REASON,
  CITY_NOT_FOUND_REASON,
  CITY_SLUG_DUPLICATE_REASON,
} from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import type { ICityDto } from '~/modules/cities/domain/city.entity';

export interface UpdateCityInput {
  id: string;
  name: string;
  stateCode: string;
  slug: string;
  hostname?: string | null;
}

export type UpdateCityOutput =
  | { success: true; city: ICityDto }
  | { success: false; reason: typeof CITY_DUPLICATE_REASON }
  | { success: false; reason: typeof CITY_SLUG_DUPLICATE_REASON }
  | { success: false; reason: typeof CITY_HOSTNAME_DUPLICATE_REASON }
  | { success: false; reason: typeof CITY_NOT_FOUND_REASON };

@Injectable()
export class UpdateCityUseCase extends AbstractUseCase<
  UpdateCityInput,
  UpdateCityOutput
> {
  constructor(private readonly cityRepository: CityRepository) {
    super();
  }

  async execute(input: UpdateCityInput): Promise<UpdateCityOutput> {
    const existing = await this.cityRepository.findById(input.id);

    if (!existing) {
      return { success: false, reason: CITY_NOT_FOUND_REASON };
    }

    const duplicateName = await this.cityRepository.existsByNameAndState(
      input.name,
      input.stateCode,
      existing.id,
    );

    if (duplicateName) {
      return { success: false, reason: CITY_DUPLICATE_REASON };
    }

    const duplicateSlug = await this.cityRepository.existsBySlug(
      input.slug,
      existing.id,
    );

    if (duplicateSlug) {
      return { success: false, reason: CITY_SLUG_DUPLICATE_REASON };
    }

    const parsedHostname =
      input.hostname === undefined
        ? existing.hostname?.toString() ?? null
        : input.hostname;
    const normalizedHostname =
      parsedHostname === null ||
      parsedHostname === undefined ||
      parsedHostname.trim() === ''
        ? null
        : parsedHostname;

    if (normalizedHostname) {
      const duplicateHostname = await this.cityRepository.existsByHostname(
        normalizedHostname,
        existing.id,
      );

      if (duplicateHostname) {
        return { success: false, reason: CITY_HOSTNAME_DUPLICATE_REASON };
      }
    }

    existing.updateDetails({
      name: input.name,
      stateCode: input.stateCode,
      slug: input.slug,
      hostname: normalizedHostname,
    });

    const saved = await this.cityRepository.save(existing);

    return { success: true, city: saved.toDto() };
  }
}
