import {
  Controller,
  Get,
  NotFoundException,
  Param,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Public } from '~/core/decorators/public.decorator';
import { FindCityByHostnameUseCase } from '~/modules/cities/application/find-city-by-hostname.use-case';
import { ListPublicCitiesUseCase } from '~/modules/cities/application/list-public-cities.use-case';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';

@ApiTags('cities')
@Controller('v1/cities')
export class CitiesPublicController {
  constructor(
    private readonly findCityByHostnameUseCase: FindCityByHostnameUseCase,
    private readonly listPublicCitiesUseCase: ListPublicCitiesUseCase,
  ) {}

  @Public()
  @Get('public')
  listPublic() {
    return this.listPublicCitiesUseCase.execute();
  }

  @Public()
  @Get('by-hostname/:host')
  async findByHostname(@Param('host') host: string) {
    const result = await this.findCityByHostnameUseCase.execute({
      hostname: host,
    });

    if (!result.success) {
      throw new NotFoundException({
        reason: CITY_NOT_FOUND_REASON,
      });
    }

    return { city: result.city };
  }
}
