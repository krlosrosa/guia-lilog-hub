import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import type { IPublicCityDto } from '~/modules/cities/domain/city.entity';

export type ListPublicCitiesOutput = { data: IPublicCityDto[] };

@Injectable()
export class ListPublicCitiesUseCase extends AbstractUseCase<
  void,
  ListPublicCitiesOutput
> {
  constructor(private readonly cityRepository: CityRepository) {
    super();
  }

  async execute(): Promise<ListPublicCitiesOutput> {
    const cities = await this.cityRepository.listActivePublic();

    return { data: cities.map((city) => city.toPublicDto()) };
  }
}
