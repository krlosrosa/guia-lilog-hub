import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { AnswerOnboardingQuestionUseCase } from '~/modules/marketing/application/answer-onboarding-question.use-case';
import { ConfirmAndGenerateContentUseCase } from '~/modules/marketing/application/confirm-and-generate-content.use-case';
import { DeleteCampaignUseCase } from '~/modules/marketing/application/delete-campaign.use-case';
import { DeletePostUseCase } from '~/modules/marketing/application/delete-post.use-case';
import { GetBrandProfileUseCase } from '~/modules/marketing/application/get-brand-profile.use-case';
import { GetCampaignUseCase } from '~/modules/marketing/application/get-campaign.use-case';
import { GetImageGenerationStatusUseCase } from '~/modules/marketing/application/get-image-generation-status.use-case';
import { GetOnboardingReviewUseCase } from '~/modules/marketing/application/get-onboarding-review.use-case';
import { GetOnboardingSessionUseCase } from '~/modules/marketing/application/get-onboarding-session.use-case';
import { ListCampaignsUseCase } from '~/modules/marketing/application/list-campaigns.use-case';
import { ListMarketingAgentsUseCase } from '~/modules/marketing/application/list-marketing-agents.use-case';
import { PatchOnboardingReviewUseCase } from '~/modules/marketing/application/patch-onboarding-review.use-case';
import { RefineContentUseCase } from '~/modules/marketing/application/refine-content.use-case';
import { RetryPostImageGenerationUseCase } from '~/modules/marketing/application/retry-post-image-generation.use-case';
import { SaveBrandProfileUseCase } from '~/modules/marketing/application/save-brand-profile.use-case';
import { StartOnboardingSessionUseCase } from '~/modules/marketing/application/start-onboarding-session.use-case';
import {
  MARKETING_AGENT_NOT_FOUND_REASON,
  MARKETING_CAMPAIGN_NOT_FOUND_REASON,
  MARKETING_INVALID_AI_OUTPUT_REASON,
  MARKETING_OUT_OF_SCOPE_REASON,
  MARKETING_POST_NOT_FOUND_REASON,
  MARKETING_QUOTA_EXCEEDED_REASON,
  MARKETING_SCOPE_FORBIDDEN_REASON,
  MARKETING_SESSION_NOT_FOUND_REASON,
  MARKETING_SESSION_NOT_READY_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';
import {
  AnswerOnboardingQuestionBodyDto,
  ListCampaignsQueryDto,
  PatchOnboardingReviewBodyDto,
  RefineContentBodyDto,
  SaveBrandProfileBodyDto,
  StartOnboardingSessionBodyDto,
} from '~/modules/marketing/infra/marketing-franchisee.dto';

type RequestWithUser = Request & { user?: AuthenticatedUser };

@ApiTags('marketing-franchisee')
@ApiBearerAuth()
@RequireRoles('FRANCHISEE')
@Controller('v1/franchisee/marketing')
export class MarketingFranchiseePortalController {
  constructor(
    private readonly listMarketingAgentsUseCase: ListMarketingAgentsUseCase,
    private readonly getBrandProfileUseCase: GetBrandProfileUseCase,
    private readonly saveBrandProfileUseCase: SaveBrandProfileUseCase,
    private readonly startOnboardingSessionUseCase: StartOnboardingSessionUseCase,
    private readonly answerOnboardingQuestionUseCase: AnswerOnboardingQuestionUseCase,
    private readonly getOnboardingSessionUseCase: GetOnboardingSessionUseCase,
    private readonly getOnboardingReviewUseCase: GetOnboardingReviewUseCase,
    private readonly patchOnboardingReviewUseCase: PatchOnboardingReviewUseCase,
    private readonly confirmAndGenerateContentUseCase: ConfirmAndGenerateContentUseCase,
    private readonly refineContentUseCase: RefineContentUseCase,
    private readonly retryPostImageGenerationUseCase: RetryPostImageGenerationUseCase,
    private readonly getImageGenerationStatusUseCase: GetImageGenerationStatusUseCase,
    private readonly listCampaignsUseCase: ListCampaignsUseCase,
    private readonly getCampaignUseCase: GetCampaignUseCase,
    private readonly deleteCampaignUseCase: DeleteCampaignUseCase,
    private readonly deletePostUseCase: DeletePostUseCase,
  ) {}

  private getUserId(request: RequestWithUser): string {
    if (!request.user?.sub) {
      throw new UnauthorizedException({ reason: 'UNAUTHORIZED' });
    }
    return request.user.sub;
  }

  private handleFranchiseeNotFound(reason: string): never {
    if (reason === FRANCHISEE_NOT_FOUND_REASON) {
      throw new NotFoundException({ reason });
    }
    throw new ForbiddenException({ reason });
  }

  @Get('agents')
  async listAgents(@Req() request: RequestWithUser) {
    const result = await this.listMarketingAgentsUseCase.execute({
      userId: this.getUserId(request),
    });

    if (!result.success) {
      this.handleFranchiseeNotFound(result.reason);
    }

    return { agents: result.agents };
  }

  @Get('brand-profile')
  async getBrandProfile(@Req() request: RequestWithUser) {
    const result = await this.getBrandProfileUseCase.execute({
      userId: this.getUserId(request),
    });

    if (!result.success) {
      this.handleFranchiseeNotFound(result.reason);
    }

    return { profile: result.profile };
  }

  @Put('brand-profile')
  async saveBrandProfile(
    @Req() request: RequestWithUser,
    @Body() body: SaveBrandProfileBodyDto,
  ) {
    const result = await this.saveBrandProfileUseCase.execute({
      userId: this.getUserId(request),
      palette: { colors: body.colors },
      brandName: body.brandName ?? null,
    });

    if (!result.success) {
      this.handleFranchiseeNotFound(result.reason);
    }

    return { profile: result.profile };
  }

  @Post('sessions')
  async startSession(
    @Req() request: RequestWithUser,
    @Body() body: StartOnboardingSessionBodyDto,
  ) {
    const result = await this.startOnboardingSessionUseCase.execute({
      userId: this.getUserId(request),
      agentKey: body.agentKey,
    });

    if (!result.success) {
      if (result.reason === MARKETING_AGENT_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      if (result.reason === MARKETING_QUOTA_EXCEEDED_REASON) {
        throw new ConflictException({ reason: result.reason });
      }
      if (result.reason === FRANCHISEE_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      throw new BadRequestException({ reason: result.reason });
    }

    return result;
  }

  @Post('sessions/:id/answers')
  async answerQuestion(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Body() body: AnswerOnboardingQuestionBodyDto,
  ) {
    const result = await this.answerOnboardingQuestionUseCase.execute({
      userId: this.getUserId(request),
      sessionId,
      answer: body.answer,
    });

    if (!result.success) {
      if (result.reason === MARKETING_SESSION_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      if (result.reason === MARKETING_SCOPE_FORBIDDEN_REASON) {
        throw new ForbiddenException({ reason: result.reason });
      }
      if (result.reason === MARKETING_QUOTA_EXCEEDED_REASON) {
        throw new ConflictException({ reason: result.reason });
      }
      if (result.reason === FRANCHISEE_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      throw new BadRequestException({ reason: result.reason });
    }

    return result;
  }

  @Get('sessions/:id')
  async getSession(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
  ) {
    const result = await this.getOnboardingSessionUseCase.execute({
      userId: this.getUserId(request),
      sessionId,
    });

    if (!result.success) {
      if (result.reason === MARKETING_SESSION_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      if (result.reason === MARKETING_SCOPE_FORBIDDEN_REASON) {
        throw new ForbiddenException({ reason: result.reason });
      }
      if (result.reason === FRANCHISEE_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      throw new BadRequestException({ reason: result.reason });
    }

    return result;
  }

  @Get('sessions/:id/review')
  async getReview(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
  ) {
    const result = await this.getOnboardingReviewUseCase.execute({
      userId: this.getUserId(request),
      sessionId,
    });

    if (!result.success) {
      if (result.reason === MARKETING_SESSION_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      if (result.reason === MARKETING_SCOPE_FORBIDDEN_REASON) {
        throw new ForbiddenException({ reason: result.reason });
      }
      this.handleFranchiseeNotFound(result.reason);
    }

    return result;
  }

  @Patch('sessions/:id/review')
  async patchReview(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Body() body: PatchOnboardingReviewBodyDto,
  ) {
    const result = await this.patchOnboardingReviewUseCase.execute({
      userId: this.getUserId(request),
      sessionId,
      answers: body.answers,
      directInstruction: body.directInstruction,
    });

    if (!result.success) {
      if (result.reason === MARKETING_SESSION_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      if (result.reason === MARKETING_SCOPE_FORBIDDEN_REASON) {
        throw new ForbiddenException({ reason: result.reason });
      }
      this.handleFranchiseeNotFound(result.reason);
    }

    return result;
  }

  @Post('sessions/:id/generate')
  async generateContent(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
  ) {
    const result = await this.confirmAndGenerateContentUseCase.execute({
      userId: this.getUserId(request),
      sessionId,
    });

    if (!result.success) {
      if (
        result.reason === MARKETING_SESSION_NOT_FOUND_REASON ||
        result.reason === FRANCHISEE_NOT_FOUND_REASON
      ) {
        throw new NotFoundException({ reason: result.reason });
      }
      if (result.reason === MARKETING_SCOPE_FORBIDDEN_REASON) {
        throw new ForbiddenException({ reason: result.reason });
      }
      if (result.reason === MARKETING_QUOTA_EXCEEDED_REASON) {
        throw new ConflictException({ reason: result.reason });
      }
      if (result.reason === MARKETING_SESSION_NOT_READY_REASON) {
        throw new BadRequestException({ reason: result.reason });
      }
      if (result.reason === MARKETING_INVALID_AI_OUTPUT_REASON) {
        throw new BadRequestException({ reason: result.reason });
      }
      throw new BadRequestException({ reason: result.reason });
    }

    return result;
  }

  @Post('posts/:id/refine')
  async refinePost(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) postId: string,
    @Body() body: RefineContentBodyDto,
  ) {
    const result = await this.refineContentUseCase.execute({
      userId: this.getUserId(request),
      postId,
      instruction: body.instruction,
    });

    if (!result.success) {
      if (result.reason === MARKETING_POST_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      if (result.reason === MARKETING_SCOPE_FORBIDDEN_REASON) {
        throw new ForbiddenException({ reason: result.reason });
      }
      if (result.reason === MARKETING_QUOTA_EXCEEDED_REASON) {
        throw new ConflictException({ reason: result.reason });
      }
      if (result.reason === MARKETING_OUT_OF_SCOPE_REASON) {
        throw new BadRequestException({ reason: result.reason });
      }
      if (result.reason === MARKETING_INVALID_AI_OUTPUT_REASON) {
        throw new BadRequestException({ reason: result.reason });
      }
      this.handleFranchiseeNotFound(result.reason);
    }

    return result;
  }

  @Post('posts/:id/images/retry')
  async retryPostImages(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) postId: string,
  ) {
    const result = await this.retryPostImageGenerationUseCase.execute({
      userId: this.getUserId(request),
      postId,
    });

    if (!result.success) {
      if (result.reason === MARKETING_POST_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      if (result.reason === MARKETING_SCOPE_FORBIDDEN_REASON) {
        throw new ForbiddenException({ reason: result.reason });
      }
      if (result.reason === MARKETING_INVALID_AI_OUTPUT_REASON) {
        throw new BadRequestException({ reason: result.reason });
      }
      this.handleFranchiseeNotFound(result.reason);
    }

    return result;
  }

  @Get('posts/:id/images/status')
  async getImageStatus(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) postId: string,
  ) {
    const result = await this.getImageGenerationStatusUseCase.execute({
      userId: this.getUserId(request),
      postId,
    });

    if (!result.success) {
      if (result.reason === MARKETING_POST_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      if (result.reason === MARKETING_SCOPE_FORBIDDEN_REASON) {
        throw new ForbiddenException({ reason: result.reason });
      }
      this.handleFranchiseeNotFound(result.reason);
    }

    return result;
  }

  @Get('campaigns')
  async listCampaigns(
    @Req() request: RequestWithUser,
    @Query() query: ListCampaignsQueryDto,
  ) {
    const result = await this.listCampaignsUseCase.execute({
      userId: this.getUserId(request),
      page: query.page,
      limit: query.limit,
    });

    if (!result.success) {
      this.handleFranchiseeNotFound(result.reason);
    }

    return result.result;
  }

  @Get('campaigns/:id')
  async getCampaign(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) campaignId: string,
  ) {
    const result = await this.getCampaignUseCase.execute({
      userId: this.getUserId(request),
      campaignId,
    });

    if (!result.success) {
      if (result.reason === MARKETING_CAMPAIGN_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      if (result.reason === MARKETING_SCOPE_FORBIDDEN_REASON) {
        throw new ForbiddenException({ reason: result.reason });
      }
      this.handleFranchiseeNotFound(result.reason);
    }

    return { campaign: result.campaign };
  }

  @Delete('campaigns/:id')
  async deleteCampaign(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) campaignId: string,
  ) {
    const result = await this.deleteCampaignUseCase.execute({
      userId: this.getUserId(request),
      campaignId,
    });

    if (!result.success) {
      if (result.reason === MARKETING_CAMPAIGN_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      this.handleFranchiseeNotFound(result.reason);
    }

    return { success: true };
  }

  @Delete('posts/:id')
  async deletePost(
    @Req() request: RequestWithUser,
    @Param('id', ParseUUIDPipe) postId: string,
  ) {
    const result = await this.deletePostUseCase.execute({
      userId: this.getUserId(request),
      postId,
    });

    if (!result.success) {
      if (result.reason === MARKETING_POST_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }
      this.handleFranchiseeNotFound(result.reason);
    }

    return { success: true };
  }
}
