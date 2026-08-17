import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import { GetCurationDetailUseCase } from '~/modules/discovery/application/get-curation-detail.use-case';
import { ListCurationEstablishmentsUseCase } from '~/modules/discovery/application/list-curation-establishments.use-case';
import { SaveCurationCorrectionUseCase } from '~/modules/discovery/application/save-curation-correction.use-case';
import { DISCOVERY_CURATION_NOT_FOUND_REASON } from '~/modules/discovery/domain/discovery-reason-codes';

import {
  ListCurationEstablishmentsQueryDto,
  SaveCurationCorrectionBodyDto,
} from './curation-admin.dto';

@ApiTags('discovery-curation-admin')
@ApiBearerAuth()
@RequireRoles('SUPER_ADMIN')
@Controller('v1/admin/discovery/curation')
export class CurationAdminController {
  constructor(
    private readonly listCurationEstablishmentsUseCase: ListCurationEstablishmentsUseCase,
    private readonly getCurationDetailUseCase: GetCurationDetailUseCase,
    private readonly saveCurationCorrectionUseCase: SaveCurationCorrectionUseCase,
  ) {}

  @Get('establishments')
  listEstablishments(@Query() query: ListCurationEstablishmentsQueryDto) {
    return this.listCurationEstablishmentsUseCase.execute({
      page: query.page,
      limit: query.limit,
      search: query.search,
      cityId: query.cityId,
      priority: query.priority,
    });
  }

  @Get('establishments/:id')
  async getEstablishmentDetail(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.getCurationDetailUseCase.execute({
      establishmentId: id,
    });

    if (!result.success) {
      throw new NotFoundException({ reason: DISCOVERY_CURATION_NOT_FOUND_REASON });
    }

    return { detail: result.detail };
  }

  @Put('establishments/:id')
  async saveCorrection(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SaveCurationCorrectionBodyDto,
  ) {
    const result = await this.saveCurationCorrectionUseCase.execute({
      establishmentId: id,
      categoryId: body.categoryId ?? null,
      services: body.services,
      specialties: body.specialties,
      attributeIds: body.attributeIds,
    });

    if (!result.success) {
      throw new NotFoundException({ reason: DISCOVERY_CURATION_NOT_FOUND_REASON });
    }

    return { staleCount: result.staleCount };
  }
}
