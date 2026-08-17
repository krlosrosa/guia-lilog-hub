import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Public } from '~/core/decorators/public.decorator';
import { GetPublicCinemaWeekUseCase } from '~/modules/cinema-agenda/application/get-public-cinema-week.use-case';
import { mapCinemaAgendaFailure } from '~/modules/cinema-agenda/infra/cinema-agenda-failure.mapper';
import { GetPublicCinemaWeekQueryDto } from '~/modules/cinema-agenda/infra/cinema-public.dto';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';

@ApiTags('cinema-public')
@Controller('v1/cities')
export class CinemaAgendaPublicController {
  constructor(
    private readonly getPublicCinemaWeekUseCase: GetPublicCinemaWeekUseCase,
  ) {}

  @Public()
  @Get(':citySlug/cinema')
  async getPublicCinemaWeek(
    @Param('citySlug') citySlug: string,
    @Query() query: GetPublicCinemaWeekQueryDto,
  ) {
    const result = await this.getPublicCinemaWeekUseCase.execute({
      citySlug,
      weekStart: query.weekStart,
    });

    if (!result.success) {
      if (result.reason === CITY_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }

      throw mapCinemaAgendaFailure(result.reason);
    }

    return result.snapshot;
  }
}
