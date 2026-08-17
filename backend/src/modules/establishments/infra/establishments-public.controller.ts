import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Public } from '~/core/decorators/public.decorator';
import { GetPublicEstablishmentUseCase } from '~/modules/establishments/application/get-public-establishment.use-case';
import { ListPublicEstablishmentsUseCase } from '~/modules/establishments/application/list-public-establishments.use-case';
import { ListPublicEstablishmentsQueryDto } from '~/modules/establishments/infra/establishments.dto';

@ApiTags('establishments')
@Controller('v1/cities')
export class EstablishmentsPublicController {
  constructor(
    private readonly listPublicEstablishmentsUseCase: ListPublicEstablishmentsUseCase,
    private readonly getPublicEstablishmentUseCase: GetPublicEstablishmentUseCase,
  ) {}

  @Public()
  @Get(':citySlug/establishments')
  async listPublicEstablishments(
    @Param('citySlug') citySlug: string,
    @Query() query: ListPublicEstablishmentsQueryDto,
  ) {
    const result = await this.listPublicEstablishmentsUseCase.execute({
      citySlug,
      page: query.page,
      limit: query.limit,
    });

    if (!result.success) {
      throw new NotFoundException({ reason: result.reason });
    }

    return result.result;
  }

  @Public()
  @Get(':citySlug/establishments/:establishmentId')
  async getPublicEstablishment(
    @Param('citySlug') citySlug: string,
    @Param('establishmentId') establishmentId: string,
  ) {
    const result = await this.getPublicEstablishmentUseCase.execute({
      citySlug,
      establishmentId,
    });

    if (!result.success) {
      throw new NotFoundException({ reason: result.reason });
    }

    return { establishment: result.establishment };
  }
}
