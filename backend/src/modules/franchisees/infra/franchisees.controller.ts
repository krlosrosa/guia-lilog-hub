import {
  Body,
  ConflictException,
  Controller,
  Delete,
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
import { CreateFranchiseeUseCase } from '~/modules/franchisees/application/create-franchisee.use-case';
import { GetFranchiseeUseCase } from '~/modules/franchisees/application/get-franchisee.use-case';
import { LinkFranchiseeCityUseCase } from '~/modules/franchisees/application/link-franchisee-city.use-case';
import { ListFranchiseesUseCase } from '~/modules/franchisees/application/list-franchisees.use-case';
import { SwapFranchiseeCityUseCase } from '~/modules/franchisees/application/swap-franchisee-city.use-case';
import { ToggleFranchiseeStatusUseCase } from '~/modules/franchisees/application/toggle-franchisee-status.use-case';
import { UnlinkFranchiseeCityUseCase } from '~/modules/franchisees/application/unlink-franchisee-city.use-case';
import { UpdateFranchiseeUseCase } from '~/modules/franchisees/application/update-franchisee.use-case';
import {
  FRANCHISEE_CITY_INACTIVE_REASON,
  FRANCHISEE_CITY_OCCUPIED_REASON,
  FRANCHISEE_EMAIL_DUPLICATE_REASON,
  FRANCHISEE_LAST_CITY_REASON,
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_REACTIVATION_CONFLICT_REASON,
  type FranchiseeFailureReason,
} from '~/modules/franchisees/domain/franchisee-reason-codes';

import {
  CreateFranchiseeBodyDto,
  LinkFranchiseeCityBodyDto,
  ListFranchiseesQueryDto,
  SwapFranchiseeCityBodyDto,
  ToggleFranchiseeStatusBodyDto,
  UpdateFranchiseeBodyDto,
} from './franchisees.dto';

const CONFLICT_REASONS = new Set<FranchiseeFailureReason>([
  FRANCHISEE_EMAIL_DUPLICATE_REASON,
  FRANCHISEE_CITY_OCCUPIED_REASON,
  FRANCHISEE_CITY_INACTIVE_REASON,
  FRANCHISEE_LAST_CITY_REASON,
  FRANCHISEE_REACTIVATION_CONFLICT_REASON,
]);

@ApiTags('franchisees')
@ApiBearerAuth()
@RequireRoles('SUPER_ADMIN')
@Controller('v1/franchisees')
export class FranchiseesController {
  constructor(
    private readonly listFranchiseesUseCase: ListFranchiseesUseCase,
    private readonly createFranchiseeUseCase: CreateFranchiseeUseCase,
    private readonly getFranchiseeUseCase: GetFranchiseeUseCase,
    private readonly updateFranchiseeUseCase: UpdateFranchiseeUseCase,
    private readonly toggleFranchiseeStatusUseCase: ToggleFranchiseeStatusUseCase,
    private readonly linkFranchiseeCityUseCase: LinkFranchiseeCityUseCase,
    private readonly unlinkFranchiseeCityUseCase: UnlinkFranchiseeCityUseCase,
    private readonly swapFranchiseeCityUseCase: SwapFranchiseeCityUseCase,
  ) {}

  @Get()
  async list(@Query() query: ListFranchiseesQueryDto) {
    return this.listFranchiseesUseCase.execute({
      page: query.page,
      limit: query.limit,
      search: query.search,
      cityId: query.cityId,
      isActive: query.isActive,
    });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() body: CreateFranchiseeBodyDto) {
    const result = await this.createFranchiseeUseCase.execute({
      name: body.name,
      email: body.email,
      phone: body.phone,
      commissionRate: body.commissionRate,
      cityIds: body.cityIds,
    });

    if (!result.success) {
      throw new ConflictException({
        reason: result.reason,
      });
    }

    return {
      franchisee: result.franchisee,
      temporaryPassword: result.temporaryPassword,
    };
  }

  @Get(':id')
  async getById(@Param('id') id: string) {
    const result = await this.getFranchiseeUseCase.execute({ id });

    if (!result.success) {
      throw new NotFoundException({
        reason: FRANCHISEE_NOT_FOUND_REASON,
      });
    }

    return { franchisee: result.franchisee };
  }

  @Patch(':id/status')
  async toggleStatus(
    @Param('id') id: string,
    @Body() body: ToggleFranchiseeStatusBodyDto,
  ) {
    const result = await this.toggleFranchiseeStatusUseCase.execute({
      id,
      isActive: body.isActive,
    });

    if (!result.success) {
      this.throwFranchiseeFailure(result.reason);
    }

    return { franchisee: result.franchisee };
  }

  @Post(':id/cities')
  @HttpCode(HttpStatus.CREATED)
  async linkCity(
    @Param('id') id: string,
    @Body() body: LinkFranchiseeCityBodyDto,
  ) {
    const result = await this.linkFranchiseeCityUseCase.execute({
      franchiseeId: id,
      cityId: body.cityId,
    });

    if (!result.success) {
      this.throwFranchiseeFailure(result.reason);
    }

    return { linked: true };
  }

  @Delete(':id/cities/:cityId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unlinkCity(
    @Param('id') id: string,
    @Param('cityId') cityId: string,
  ): Promise<void> {
    const result = await this.unlinkFranchiseeCityUseCase.execute({
      franchiseeId: id,
      cityId,
    });

    if (!result.success) {
      this.throwFranchiseeFailure(result.reason);
    }
  }

  @Patch(':id/cities/:cityId')
  async swapCity(
    @Param('id') id: string,
    @Param('cityId') cityId: string,
    @Body() body: SwapFranchiseeCityBodyDto,
  ) {
    const result = await this.swapFranchiseeCityUseCase.execute({
      franchiseeId: id,
      fromCityId: cityId,
      toCityId: body.newCityId,
    });

    if (!result.success) {
      this.throwFranchiseeFailure(result.reason);
    }

    return { swapped: true };
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: UpdateFranchiseeBodyDto) {
    const result = await this.updateFranchiseeUseCase.execute({
      id,
      name: body.name,
      phone: body.phone,
      commissionRate: body.commissionRate,
    });

    if (!result.success) {
      throw new NotFoundException({
        reason: FRANCHISEE_NOT_FOUND_REASON,
      });
    }

    return { franchisee: result.franchisee };
  }

  private throwFranchiseeFailure(reason: FranchiseeFailureReason): never {
    if (reason === FRANCHISEE_NOT_FOUND_REASON) {
      throw new NotFoundException({
        reason: FRANCHISEE_NOT_FOUND_REASON,
      });
    }

    if (CONFLICT_REASONS.has(reason)) {
      throw new ConflictException({
        reason,
      });
    }

    throw new ConflictException({
      reason,
    });
  }
}
