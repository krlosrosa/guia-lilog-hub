import { Module } from '@nestjs/common';

import { CreateCityUseCase } from '~/modules/cities/application/create-city.use-case';
import {
  CitiesFacade,
  CitiesFacadeImpl,
} from '~/modules/cities/application/facades/cities.facade';
import { FindCityByHostnameUseCase } from '~/modules/cities/application/find-city-by-hostname.use-case';
import { ListCitiesUseCase } from '~/modules/cities/application/list-cities.use-case';
import { ListPublicCitiesUseCase } from '~/modules/cities/application/list-public-cities.use-case';
import { ToggleCityStatusUseCase } from '~/modules/cities/application/toggle-city-status.use-case';
import { UpdateCityUseCase } from '~/modules/cities/application/update-city.use-case';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';

import { CitiesPublicController } from './infra/cities-public.controller';
import { CitiesController } from './infra/cities.controller';
import { DrizzleCityRepository } from './infra/drizzle-city.repository';

@Module({
  controllers: [CitiesController, CitiesPublicController],
  providers: [
    ListCitiesUseCase,
    ListPublicCitiesUseCase,
    FindCityByHostnameUseCase,
    CreateCityUseCase,
    UpdateCityUseCase,
    ToggleCityStatusUseCase,
    {
      provide: CitiesFacade,
      useClass: CitiesFacadeImpl,
    },
    {
      provide: CityRepository,
      useClass: DrizzleCityRepository,
    },
  ],
  exports: [CitiesFacade],
})
export class CitiesModule {}
