import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
import { GetFranchiseeCommissionsSummaryUseCase } from '~/modules/billing/application/use-cases/get-franchisee-commissions-summary/get-franchisee-commissions-summary.use-case';
import { ListFranchiseeClientsUseCase } from '~/modules/billing/application/use-cases/list-franchisee-clients/list-franchisee-clients.use-case';
import { ListFranchiseeCommissionsUseCase } from '~/modules/billing/application/use-cases/list-franchisee-commissions/list-franchisee-commissions.use-case';
import {
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_SCOPE_FORBIDDEN_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';

import {
  GetFranchiseeCommissionsSummaryQueryDto,
  ListFranchiseeClientsQueryDto,
  ListFranchiseeCommissionsQueryDto,
} from './franchisee-billing.dto';

type RequestWithUser = Request & { user?: AuthenticatedUser };

@ApiTags('franchisee-billing')
@ApiBearerAuth()
@RequireRoles('FRANCHISEE')
@Controller('v1/franchisee')
export class FranchiseeBillingController {
  constructor(
    private readonly listFranchiseeCommissionsUseCase: ListFranchiseeCommissionsUseCase,
    private readonly getFranchiseeCommissionsSummaryUseCase: GetFranchiseeCommissionsSummaryUseCase,
    private readonly listFranchiseeClientsUseCase: ListFranchiseeClientsUseCase,
  ) {}

  @Get('commissions')
  async listCommissions(
    @Req() request: RequestWithUser,
    @Query() query: ListFranchiseeCommissionsQueryDto,
  ) {
    const authUser = this.requireAuthUser(request);

    const result = await this.listFranchiseeCommissionsUseCase.execute({
      userId: authUser.sub,
      page: query.page,
      limit: query.limit,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      establishmentId: query.establishmentId,
      billingType: query.billingType,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return result.result;
  }

  @Get('commissions/summary')
  async getCommissionsSummary(
    @Req() request: RequestWithUser,
    @Query() query: GetFranchiseeCommissionsSummaryQueryDto,
  ) {
    const authUser = this.requireAuthUser(request);

    const result = await this.getFranchiseeCommissionsSummaryUseCase.execute({
      userId: authUser.sub,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      establishmentId: query.establishmentId,
      billingType: query.billingType,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return result.summary;
  }

  @Get('clients')
  async listClients(
    @Req() request: RequestWithUser,
    @Query() query: ListFranchiseeClientsQueryDto,
  ) {
    const authUser = this.requireAuthUser(request);

    const result = await this.listFranchiseeClientsUseCase.execute({
      userId: authUser.sub,
      page: query.page,
      limit: query.limit,
      establishmentId: query.establishmentId,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return result.result;
  }

  private requireAuthUser(request: RequestWithUser): AuthenticatedUser {
    if (!request.user?.sub) {
      throw new UnauthorizedException({ reason: 'UNAUTHORIZED' });
    }

    return request.user;
  }

  private mapFailure(reason: string): Error {
    if (reason === FRANCHISEE_SCOPE_FORBIDDEN_REASON) {
      return new ForbiddenException({ reason: FRANCHISEE_SCOPE_FORBIDDEN_REASON });
    }

    return new NotFoundException({ reason: FRANCHISEE_NOT_FOUND_REASON });
  }
}
