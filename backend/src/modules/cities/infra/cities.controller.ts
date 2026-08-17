import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import { CreateCityUseCase } from '~/modules/cities/application/create-city.use-case';
import { ListCitiesUseCase } from '~/modules/cities/application/list-cities.use-case';
import { ToggleCityStatusUseCase } from '~/modules/cities/application/toggle-city-status.use-case';
import { UpdateCityUseCase } from '~/modules/cities/application/update-city.use-case';
import {
  CITY_NOT_FOUND_REASON,
} from '~/modules/cities/domain/city-reason-codes';

import {
  CreateCityBodyDto,
  ListCitiesQueryDto,
  ToggleCityStatusBodyDto,
  UpdateCityBodyDto,
} from './cities.dto';

@ApiTags('cities')
@ApiBearerAuth()
@RequireRoles('SUPER_ADMIN')
@Controller('v1/cities')
export class CitiesController {
  constructor(
    private readonly listCitiesUseCase: ListCitiesUseCase,
    private readonly createCityUseCase: CreateCityUseCase,
    private readonly updateCityUseCase: UpdateCityUseCase,
    private readonly toggleCityStatusUseCase: ToggleCityStatusUseCase,
  ) {}

  @Get()
  async list(@Query() query: ListCitiesQueryDto) {
    return this.listCitiesUseCase.execute({
      page: query.page,
      limit: query.limit,
      search: query.search,
      stateCode: query.stateCode,
      isActive: query.isActive,
    });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() body: CreateCityBodyDto) {
    const result = await this.createCityUseCase.execute({
      name: body.name,
      stateCode: body.stateCode,
      slug: body.slug,
      hostname: body.hostname,
    });

    if (!result.success) {
      throw new ConflictException({
        reason: result.reason,
      });
    }

    return { city: result.city };
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: UpdateCityBodyDto) {
    const result = await this.updateCityUseCase.execute({
      id,
      name: body.name,
      stateCode: body.stateCode,
      slug: body.slug,
      hostname: body.hostname,
    });

    if (!result.success) {
      if (result.reason === CITY_NOT_FOUND_REASON) {
        throw new NotFoundException({
          reason: CITY_NOT_FOUND_REASON,
        });
      }
      throw new ConflictException({
        reason: result.reason,
      });
    }

    return { city: result.city };
  }

  @Patch(':id/status')
  async toggleStatus(
    @Param('id') id: string,
    @Body() body: ToggleCityStatusBodyDto,
  ) {
    const result = await this.toggleCityStatusUseCase.execute({
      id,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw new NotFoundException({
        reason: CITY_NOT_FOUND_REASON,
      });
    }

    return { city: result.city };
  }
}
