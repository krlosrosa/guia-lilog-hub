import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
import { GetCityCurationEstablishmentUseCase } from '~/modules/discovery/application/city-curation/get-city-curation-establishment.use-case';
import { ListCityCurationEstablishmentsUseCase } from '~/modules/discovery/application/city-curation/list-city-curation-establishments.use-case';
import { UpdateCityCurationEstablishmentUseCase } from '~/modules/discovery/application/city-curation/update-city-curation-establishment.use-case';
import type { DiscoveryActor } from '~/modules/discovery/domain/city-scope.port';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_CURATION_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

import {
  GetCityCurationEstablishmentQueryDto,
  ListCityCurationEstablishmentsQueryDto,
  UpdateCityCurationEstablishmentBodyDto,
} from './dto/city-curation.dto';

type RequestWithUser = Request & { user?: AuthenticatedUser };

@ApiTags('discovery-curation-franchisee')
@ApiBearerAuth()
@RequireRoles('FRANCHISEE')
@Controller('v1/franchisee/discovery/curation')
export class FranchiseeCurationController {
  constructor(
    private readonly listCityCurationEstablishmentsUseCase: ListCityCurationEstablishmentsUseCase,
    private readonly getCityCurationEstablishmentUseCase: GetCityCurationEstablishmentUseCase,
    private readonly updateCityCurationEstablishmentUseCase: UpdateCityCurationEstablishmentUseCase,
  ) {}

  @Get('establishments')
  async listEstablishments(
    @Req() request: RequestWithUser,
    @Query() query: ListCityCurationEstablishmentsQueryDto,
  ) {
    const result = await this.listCityCurationEstablishmentsUseCase.execute({
      cityId: query.cityId,
      actor: this.toActor(request),
      page: query.page,
      limit: query.limit,
      search: query.search,
      priority: query.priority,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return result.result;
  }

  @Get('establishments/:id')
  async getEstablishmentDetail(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: GetCityCurationEstablishmentQueryDto,
  ) {
    const result = await this.getCityCurationEstablishmentUseCase.execute({
      cityId: query.cityId,
      establishmentId: id,
      actor: this.toActor(request),
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return {
      detail: result.detail,
      categoryOptions: result.categoryOptions,
      attributeOptions: result.attributeOptions,
    };
  }

  @Put('establishments/:id')
  async saveCorrection(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCityCurationEstablishmentBodyDto,
  ) {
    const result = await this.updateCityCurationEstablishmentUseCase.execute({
      cityId: body.cityId,
      establishmentId: id,
      actor: this.toActor(request),
      categoryId: body.categoryId ?? null,
      services: body.services,
      specialties: body.specialties,
      attributeIds: body.attributeIds,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { staleCount: result.staleCount };
  }

  private toActor(request: RequestWithUser): DiscoveryActor {
    const user = this.requireAuthUser(request);

    return {
      userId: user.sub,
      role: 'FRANCHISEE',
    };
  }

  private requireAuthUser(request: RequestWithUser): AuthenticatedUser {
    if (!request.user?.sub) {
      throw new UnauthorizedException({ reason: 'UNAUTHORIZED' });
    }

    return request.user;
  }

  private mapFailure(reason: string): Error {
    if (reason === DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON) {
      return new ForbiddenException({
        reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
      });
    }

    return new NotFoundException({ reason: DISCOVERY_CURATION_NOT_FOUND_REASON });
  }
}
