import {
  BadGatewayException,
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
import { CancelSubscriptionUseCase } from '~/modules/billing/application/use-cases/cancel-subscription.use-case';
import type { ICreateCheckoutSessionUseCaseRequestDto } from '~/modules/billing/application/use-cases/create-checkout-session/create-checkout-session.interface';
import { CreateCheckoutSessionUseCase } from '~/modules/billing/application/use-cases/create-checkout-session/create-checkout-session.use-case';
import { GetCheckoutPreviewUseCase } from '~/modules/billing/application/use-cases/get-checkout-preview.use-case';
import { GetCheckoutSessionStatusUseCase } from '~/modules/billing/application/use-cases/get-checkout-session-status/get-checkout-session-status.use-case';
import { GetEstablishmentBillingOverviewUseCase } from '~/modules/billing/application/use-cases/get-establishment-billing-overview.use-case';
import { ListEstablishmentInvoicesUseCase } from '~/modules/billing/application/use-cases/list-establishment-invoices/list-establishment-invoices.use-case';
import {
  ASAAS_CLIENT_ERROR_REASON,
  ASAAS_NETWORK_ERROR_REASON,
  ASAAS_RESPONSE_INVALID_REASON,
  ASAAS_SERVER_ERROR_REASON,
  ASAAS_TIMEOUT_REASON,
  BASE_SUBSCRIPTION_ALREADY_EXISTS_REASON,
  BASE_SUBSCRIPTION_REQUIRED_REASON,
  CATALOG_ITEM_INVALID_TYPE_REASON,
  CATALOG_ITEM_NOT_CONTRACTABLE_REASON,
  CATALOG_ITEM_NOT_FOUND_REASON,
  CATALOG_ITEM_REQUIRED_REASON,
  CHECKOUT_SESSION_ALREADY_OPEN_REASON,
  CITY_PRICE_NOT_CONFIGURED_REASON,
  MODULE_ALREADY_CONTRACTED_REASON,
  SUBSCRIPTION_FORBIDDEN_REASON,
  SUBSCRIPTION_NOT_FOUND_REASON,
  type AsaasFailureReason,
} from '~/modules/billing/domain/billing-reason-codes';
import { ESTABLISHMENT_OWNER_NOT_FOUND_REASON } from '~/modules/establishment-owners/domain/establishment-owner-reason-codes';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import {
  CITY_CONTEXT_REQUEST_KEY,
  CityContextGuard,
} from '~/modules/establishments/infra/city-context.guard';

import {
  CreateEstablishmentCheckoutSessionBodyDto,
  ListEstablishmentInvoicesQueryDto,
  CancelSubscriptionBodyDto,
  type CheckoutSessionStatusResponseDto,
  type CreateCheckoutSessionResponseDto,
} from './owner-billing.dto';

type RequestWithContext = Request & {
  user?: AuthenticatedUser;
  [CITY_CONTEXT_REQUEST_KEY]?: string;
};

const CHECKOUT_THROTTLE = {
  default: {
    limit: process.env.NODE_ENV === 'prod' ? 5 : 20,
    ttl: 60_000,
  },
} as const;

/**
 * The processing screen polls the session every 3 seconds for up to 3 minutes,
 * which is 20 requests per minute of legitimate traffic. Reusing
 * `CHECKOUT_THROTTLE` here would cut the owner off at the exact rate the screen
 * needs in production, so the read route gets double the polling rate — room
 * for a retry or a second tab without turning the throttle into a way of
 * hiding a session behind a 429.
 */
const CHECKOUT_STATUS_THROTTLE = {
  default: {
    limit: 40,
    ttl: 60_000,
  },
} as const;

@ApiTags('billing-owner')
@ApiBearerAuth()
@RequireRoles('ESTABLISHMENT_OWNER')
@UseGuards(CityContextGuard)
@Controller('v1/billing')
export class OwnerBillingController {
  constructor(
    private readonly establishmentOwnerRepository: EstablishmentOwnerRepository,
    private readonly getEstablishmentBillingOverviewUseCase: GetEstablishmentBillingOverviewUseCase,
    private readonly getCheckoutPreviewUseCase: GetCheckoutPreviewUseCase,
    private readonly cancelSubscriptionUseCase: CancelSubscriptionUseCase,
    private readonly listEstablishmentInvoicesUseCase: ListEstablishmentInvoicesUseCase,
    private readonly createCheckoutSessionUseCase: CreateCheckoutSessionUseCase,
    private readonly getCheckoutSessionStatusUseCase: GetCheckoutSessionStatusUseCase,
  ) {}

  @Get('establishments/:id/overview')
  async getOverview(
    @Req() request: RequestWithContext,
    @Param('id', ParseUUIDPipe) establishmentId: string,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.getEstablishmentBillingOverviewUseCase.execute({
      ownerId,
      cityId,
      establishmentId,
    });

    if (!result.success) {
      if (result.reason === ESTABLISHMENT_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }

      throw new ForbiddenException({ reason: ESTABLISHMENT_FORBIDDEN_REASON });
    }

    return { overview: result.overview };
  }

  @Get('establishments/:id/checkout-preview')
  async getCheckoutPreview(
    @Req() request: RequestWithContext,
    @Param('id', ParseUUIDPipe) establishmentId: string,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.getCheckoutPreviewUseCase.execute({
      ownerId,
      cityId,
      establishmentId,
    });

    if (!result.success) {
      if (result.reason === ESTABLISHMENT_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }

      if (result.reason === ESTABLISHMENT_FORBIDDEN_REASON) {
        throw new ForbiddenException({ reason: ESTABLISHMENT_FORBIDDEN_REASON });
      }

      throw new BadRequestException({ reason: result.reason });
    }

    return { quote: result.quote };
  }

  @Post('establishments/:id/checkout-sessions')
  @Throttle(CHECKOUT_THROTTLE)
  async createEstablishmentCheckoutSession(
    @Req() request: RequestWithContext,
    @Param('id', ParseUUIDPipe) establishmentId: string,
    @Body() body: CreateEstablishmentCheckoutSessionBodyDto,
  ): Promise<CreateCheckoutSessionResponseDto> {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.createCheckoutSessionUseCase.execute(
      this.toCreateCheckoutSessionInput(
        { ownerId, cityId, establishmentId },
        body,
      ),
    );

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return result.result;
  }

  /**
   * Payment method change: the subscription in the path is what identifies the
   * intent, so there is no body to send — the new method is picked on the
   * Asaas-hosted page.
   */
  @Post('subscriptions/:id/checkout-sessions')
  @Throttle(CHECKOUT_THROTTLE)
  async createSubscriptionCheckoutSession(
    @Req() request: RequestWithContext,
    @Param('id', ParseUUIDPipe) subscriptionId: string,
  ): Promise<CreateCheckoutSessionResponseDto> {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.createCheckoutSessionUseCase.execute({
      ownerId,
      cityId,
      intent: 'PAYMENT_METHOD_CHANGE',
      subscriptionId,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return result.result;
  }

  @Get('checkout-sessions/:id')
  @Throttle(CHECKOUT_STATUS_THROTTLE)
  async getCheckoutSessionStatus(
    @Req() request: RequestWithContext,
    @Param('id', ParseUUIDPipe) sessionId: string,
  ): Promise<CheckoutSessionStatusResponseDto> {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.getCheckoutSessionStatusUseCase.execute({
      ownerId,
      cityId,
      sessionId,
    });

    // The use case already collapses "not yours" into "not found"; there is no
    // forbidden branch to map here on purpose.
    if (!result.success) {
      throw new NotFoundException({ reason: result.reason });
    }

    return result.result;
  }

  @Delete('subscriptions/:id')
  @HttpCode(HttpStatus.OK)
  async cancelSubscription(
    @Req() request: RequestWithContext,
    @Param('id', ParseUUIDPipe) subscriptionId: string,
    @Body() body?: CancelSubscriptionBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.cancelSubscriptionUseCase.execute({
      ownerId,
      cityId,
      subscriptionId,
      reason: body?.reason?.trim() || null,
      notes: body?.notes?.trim() || null,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { result: result.result };
  }

  @Get('establishments/:id/invoices')
  async listEstablishmentInvoices(
    @Req() request: RequestWithContext,
    @Param('id', ParseUUIDPipe) establishmentId: string,
    @Query() query: ListEstablishmentInvoicesQueryDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.listEstablishmentInvoicesUseCase.execute({
      ownerId,
      cityId,
      establishmentId,
      page: query.page,
      limit: query.limit,
      status: query.status,
      dueDateFrom: query.dueDateFrom,
      dueDateTo: query.dueDateTo,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    if (!result.success) {
      if (result.reason === ESTABLISHMENT_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }

      throw new ForbiddenException({ reason: ESTABLISHMENT_FORBIDDEN_REASON });
    }

    return result.result;
  }

  /**
   * Bridges the flat request body to the intent-discriminated input of the use
   * case: MODULE and SERVICE only typecheck with the catalog item in hand, and
   * BASE_SUBSCRIPTION only without it.
   */
  private toCreateCheckoutSessionInput(
    scope: { ownerId: string; cityId: string; establishmentId: string },
    body: CreateEstablishmentCheckoutSessionBodyDto,
  ): ICreateCheckoutSessionUseCaseRequestDto {
    if (body.intent === 'BASE_SUBSCRIPTION') {
      return { ...scope, intent: body.intent };
    }

    if (!body.catalogItemId) {
      throw new BadRequestException({ reason: CATALOG_ITEM_REQUIRED_REASON });
    }

    return { ...scope, intent: body.intent, catalogItemId: body.catalogItemId };
  }

  private mapFailure(reason: string): Error {
    if (reason === ESTABLISHMENT_NOT_FOUND_REASON) {
      return new NotFoundException({ reason });
    }

    if (
      reason === ESTABLISHMENT_FORBIDDEN_REASON ||
      reason === SUBSCRIPTION_FORBIDDEN_REASON
    ) {
      return new ForbiddenException({ reason });
    }

    if (reason === SUBSCRIPTION_NOT_FOUND_REASON) {
      return new NotFoundException({ reason });
    }

    if (
      reason === CITY_PRICE_NOT_CONFIGURED_REASON ||
      reason === BASE_SUBSCRIPTION_ALREADY_EXISTS_REASON ||
      reason === BASE_SUBSCRIPTION_REQUIRED_REASON ||
      reason === MODULE_ALREADY_CONTRACTED_REASON ||
      reason === CATALOG_ITEM_NOT_CONTRACTABLE_REASON ||
      reason === CATALOG_ITEM_INVALID_TYPE_REASON ||
      reason === CATALOG_ITEM_REQUIRED_REASON ||
      reason === CHECKOUT_SESSION_ALREADY_OPEN_REASON ||
      reason === ASAAS_CLIENT_ERROR_REASON ||
      reason === ASAAS_RESPONSE_INVALID_REASON
    ) {
      return new BadRequestException({ reason });
    }

    if (reason === CATALOG_ITEM_NOT_FOUND_REASON) {
      return new NotFoundException({ reason });
    }

    if (
      reason === ASAAS_SERVER_ERROR_REASON ||
      reason === ASAAS_NETWORK_ERROR_REASON ||
      reason === ASAAS_TIMEOUT_REASON
    ) {
      return new BadGatewayException({ reason: reason as AsaasFailureReason });
    }

    return new BadRequestException({ reason });
  }

  private async resolveTenantContext(
    request: RequestWithContext,
  ): Promise<{ ownerId: string; cityId: string }> {
    const authUser = this.requireAuthUser(request);
    const cityId = this.requireCityId(request);

    const owner = await this.establishmentOwnerRepository.findByUserId(
      authUser.sub,
    );

    if (!owner) {
      throw new NotFoundException({
        reason: ESTABLISHMENT_OWNER_NOT_FOUND_REASON,
      });
    }

    return { ownerId: owner.id, cityId };
  }

  private requireAuthUser(request: RequestWithContext): AuthenticatedUser {
    if (!request.user?.sub) {
      throw new UnauthorizedException({ reason: 'UNAUTHORIZED' });
    }

    return request.user;
  }

  private requireCityId(request: RequestWithContext): string {
    const cityId = request[CITY_CONTEXT_REQUEST_KEY];

    if (!cityId) {
      throw new UnauthorizedException({ reason: 'CITY_CONTEXT_REQUIRED' });
    }

    return cityId;
  }
}
