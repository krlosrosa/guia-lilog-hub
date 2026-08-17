import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { CITY_CONTEXT_HEADER } from '~/common/city-context/city-context.constants';
import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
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
import { GetEstablishmentReviewSummaryUseCase } from '~/modules/reviews/application/get-establishment-review-summary.use-case';
import { ListEstablishmentReviewsUseCase } from '~/modules/reviews/application/list-establishment-reviews.use-case';
import { RemoveReviewReplyUseCase } from '~/modules/reviews/application/remove-review-reply.use-case';
import { ReplyToReviewUseCase } from '~/modules/reviews/application/reply-to-review.use-case';
import { ReportReviewUseCase } from '~/modules/reviews/application/report-review.use-case';
import { UpdateReviewReplyUseCase } from '~/modules/reviews/application/update-review-reply.use-case';
import {
  REVIEW_ALREADY_ANSWERED_REASON,
  REVIEW_NOT_FOUND_REASON,
  REVIEW_REPLY_INVALID_REASON,
  REVIEW_REPLY_NOT_FOUND_REASON,
  REVIEW_REPORT_ALREADY_PENDING_REASON,
  type ReviewFailureReason,
} from '~/modules/reviews/domain/review-reason-codes';
import {
  ListReviewsQueryDto,
  ReportReviewBodyDto,
  ReviewReplyBodyDto,
} from '~/modules/reviews/infra/reviews.dto';
import {
  toReviewDto,
  toReviewReportDto,
  toReviewSummaryDto,
} from '~/modules/reviews/infra/reviews.mapper';

type RequestWithContext = Request & {
  user?: AuthenticatedUser;
  [CITY_CONTEXT_REQUEST_KEY]?: string;
};

@ApiTags('reviews')
@ApiBearerAuth()
@RequireRoles('ESTABLISHMENT_OWNER')
@UseGuards(CityContextGuard)
@Controller('v1/establishments/:establishmentId/reviews')
export class ReviewsController {
  constructor(
    private readonly establishmentOwnerRepository: EstablishmentOwnerRepository,
    private readonly listEstablishmentReviewsUseCase: ListEstablishmentReviewsUseCase,
    private readonly getEstablishmentReviewSummaryUseCase: GetEstablishmentReviewSummaryUseCase,
    private readonly replyToReviewUseCase: ReplyToReviewUseCase,
    private readonly updateReviewReplyUseCase: UpdateReviewReplyUseCase,
    private readonly removeReviewReplyUseCase: RemoveReviewReplyUseCase,
    private readonly reportReviewUseCase: ReportReviewUseCase,
  ) {}

  @Get()
  async list(
    @Req() request: RequestWithContext,
    @Param('establishmentId', ParseUUIDPipe) establishmentId: string,
    @Query() query: ListReviewsQueryDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.listEstablishmentReviewsUseCase.execute({
      establishmentId,
      ownerId,
      cityId,
      page: query.page,
      limit: query.limit,
      replyStatus: query.replyStatus,
      rating: query.rating,
      sortOrder: query.sortOrder,
    });

    if ('success' in result) {
      this.throwScopeFailure(result.reason);
    }

    return {
      data: result.data.map(toReviewDto),
      meta: result.meta,
    };
  }

  @Get('summary')
  async summary(
    @Req() request: RequestWithContext,
    @Param('establishmentId', ParseUUIDPipe) establishmentId: string,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.getEstablishmentReviewSummaryUseCase.execute({
      establishmentId,
      ownerId,
      cityId,
    });

    if (!result.success) {
      this.throwScopeFailure(result.reason);
    }

    return { summary: toReviewSummaryDto(result.summary) };
  }

  @Post(':reviewId/reply')
  @HttpCode(HttpStatus.CREATED)
  async reply(
    @Req() request: RequestWithContext,
    @Param('establishmentId', ParseUUIDPipe) establishmentId: string,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
    @Body() body: ReviewReplyBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.replyToReviewUseCase.execute({
      establishmentId,
      ownerId,
      cityId,
      reviewId,
      replyText: body.replyText,
    });

    if (!result.success) {
      this.throwReviewFailure(result.reason);
    }

    return { review: toReviewDto(result.review) };
  }

  @Patch(':reviewId/reply')
  async updateReply(
    @Req() request: RequestWithContext,
    @Param('establishmentId', ParseUUIDPipe) establishmentId: string,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
    @Body() body: ReviewReplyBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.updateReviewReplyUseCase.execute({
      establishmentId,
      ownerId,
      cityId,
      reviewId,
      replyText: body.replyText,
    });

    if (!result.success) {
      this.throwReviewFailure(result.reason);
    }

    return { review: toReviewDto(result.review) };
  }

  @Delete(':reviewId/reply')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeReply(
    @Req() request: RequestWithContext,
    @Param('establishmentId', ParseUUIDPipe) establishmentId: string,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.removeReviewReplyUseCase.execute({
      establishmentId,
      ownerId,
      cityId,
      reviewId,
    });

    if (!result.success) {
      this.throwReviewFailure(result.reason);
    }
  }

  @Post(':reviewId/report')
  @HttpCode(HttpStatus.CREATED)
  async report(
    @Req() request: RequestWithContext,
    @Param('establishmentId', ParseUUIDPipe) establishmentId: string,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
    @Body() body: ReportReviewBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.reportReviewUseCase.execute({
      establishmentId,
      ownerId,
      cityId,
      reviewId,
      reason: body.reason,
      description: body.description,
    });

    if (!result.success) {
      this.throwReviewFailure(result.reason);
    }

    return { report: toReviewReportDto(result.report) };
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
      throw new BadRequestException({
        reason: 'CITY_CONTEXT_REQUIRED',
        header: CITY_CONTEXT_HEADER,
      });
    }

    return cityId;
  }

  private throwScopeFailure(
    reason:
      | typeof ESTABLISHMENT_NOT_FOUND_REASON
      | typeof ESTABLISHMENT_FORBIDDEN_REASON,
  ): never {
    if (reason === ESTABLISHMENT_NOT_FOUND_REASON) {
      throw new NotFoundException({ reason });
    }

    throw new ForbiddenException({ reason });
  }

  private throwReviewFailure(
    reason:
      | ReviewFailureReason
      | typeof ESTABLISHMENT_NOT_FOUND_REASON
      | typeof ESTABLISHMENT_FORBIDDEN_REASON,
  ): never {
    if (
      reason === ESTABLISHMENT_NOT_FOUND_REASON ||
      reason === REVIEW_NOT_FOUND_REASON
    ) {
      throw new NotFoundException({ reason });
    }

    if (reason === ESTABLISHMENT_FORBIDDEN_REASON) {
      throw new ForbiddenException({ reason });
    }

    if (
      reason === REVIEW_ALREADY_ANSWERED_REASON ||
      reason === REVIEW_REPORT_ALREADY_PENDING_REASON
    ) {
      throw new ConflictException({ reason });
    }

    if (
      reason === REVIEW_REPLY_INVALID_REASON ||
      reason === REVIEW_REPLY_NOT_FOUND_REASON
    ) {
      throw new BadRequestException({ reason });
    }

    throw new BadRequestException({ reason });
  }
}
