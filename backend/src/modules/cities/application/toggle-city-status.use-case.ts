import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import type { ICityDto } from '~/modules/cities/domain/city.entity';


export interface ToggleCityStatusInput {
  id: string;
  isActive: boolean;
}

export type ToggleCityStatusOutput =
  | { success: true; city: ICityDto }
  | { success: false; reason: typeof CITY_NOT_FOUND_REASON };

@Injectable()
export class ToggleCityStatusUseCase extends AbstractUseCase<
  ToggleCityStatusInput,
  ToggleCityStatusOutput
> {
  constructor(private readonly cityRepository: CityRepository) {
    super();
  }

  async execute(input: ToggleCityStatusInput): Promise<ToggleCityStatusOutput> {
    const existing = await this.cityRepository.findById(input.id);

    if (!existing) {
      return { success: false, reason: CITY_NOT_FOUND_REASON };
    }

    existing.setActive(input.isActive);

    const saved = await this.cityRepository.save(existing);

    return { success: true, city: saved.toDto() };
  }
}
