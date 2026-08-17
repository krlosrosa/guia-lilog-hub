import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpException,
  HttpStatus,
  NotFoundException,
  Post,
  Req,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
import { RunTestMessageUseCase } from '~/modules/guide-assistant/application/run-test-message.use-case';
import {
  GUIDE_ASSISTANT_CITY_INACTIVE_REASON,
  GUIDE_ASSISTANT_CITY_NOT_FOUND_REASON,
  GUIDE_ASSISTANT_CONVERSATION_NOT_FOUND_REASON,
  GUIDE_ASSISTANT_RATE_LIMITED_REASON,
  GUIDE_ASSISTANT_SEARCH_UNAVAILABLE_REASON,
  type GuideAssistantFailureReason,
} from '~/modules/guide-assistant/domain/guide-assistant-reason-codes';
import { RunTestMessageBodyDto } from '~/modules/guide-assistant/infra/guide-assistant.dto';

type RequestWithUser = Request & {
  user?: AuthenticatedUser;
};

const GUIDE_ASSISTANT_TEST_THROTTLE = {
  default: {
    limit: process.env.NODE_ENV === 'prod' ? 20 : 60,
    ttl: 60_000,
  },
} as const;

const GUIDE_ASSISTANT_NOT_FOUND_REASONS = new Set<string>([
  GUIDE_ASSISTANT_CITY_NOT_FOUND_REASON,
  GUIDE_ASSISTANT_CONVERSATION_NOT_FOUND_REASON,
]);

const GUIDE_ASSISTANT_BAD_REQUEST_REASONS = new Set<string>([
  GUIDE_ASSISTANT_CITY_INACTIVE_REASON,
]);

@ApiTags('guide-assistant-admin')
@ApiBearerAuth()
@RequireRoles('SUPER_ADMIN')
@Controller('v1/admin/guide-assistant')
export class GuideAssistantAdminController {
  constructor(private readonly runTestMessageUseCase: RunTestMessageUseCase) {}

  @Post('test')
  @HttpCode(HttpStatus.OK)
  @Throttle(GUIDE_ASSISTANT_TEST_THROTTLE)
  @ApiOperation({ summary: 'Run a local test message through the guide assistant' })
  async runTest(
    @Body() body: RunTestMessageBodyDto,
    @Req() request: RequestWithUser,
  ) {
    const user = request.user;

    if (!user?.sub) {
      throw new NotFoundException({ reason: GUIDE_ASSISTANT_CITY_NOT_FOUND_REASON });
    }

    const result = await this.runTestMessageUseCase.execute({
      citySlug: body.citySlug,
      message: body.message,
      conversationId: body.conversationId,
      adminUserId: user.sub,
    });

    if (!result.success) {
      this.throwForReason(result.reason);
    }

    return {
      conversationId: result.conversationId,
      reply: {
        text: result.reply.text,
        suggestions: result.reply.suggestions,
        isFallback: result.reply.isFallback,
      },
      debug: result.debug,
    };
  }

  private throwForReason(reason: GuideAssistantFailureReason): never {
    if (GUIDE_ASSISTANT_NOT_FOUND_REASONS.has(reason)) {
      throw new NotFoundException({ reason });
    }

    if (GUIDE_ASSISTANT_BAD_REQUEST_REASONS.has(reason)) {
      throw new BadRequestException({ reason });
    }

    if (reason === GUIDE_ASSISTANT_RATE_LIMITED_REASON) {
      throw new HttpException({ reason }, HttpStatus.TOO_MANY_REQUESTS);
    }

    if (reason === GUIDE_ASSISTANT_SEARCH_UNAVAILABLE_REASON) {
      throw new ServiceUnavailableException({ reason });
    }

    throw new BadRequestException({ reason });
  }
}
