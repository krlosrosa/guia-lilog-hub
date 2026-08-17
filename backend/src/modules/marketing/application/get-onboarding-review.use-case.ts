import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import {
  assertFranchiseeScope,
  resolveMarketingFranchiseeScope,
} from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
import { MarketingOnboardingSessionRepository } from '~/modules/marketing/domain/marketing-onboarding-session-repository.port';
import {
  MARKETING_SCOPE_FORBIDDEN_REASON,
  MARKETING_SESSION_NOT_FOUND_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';
import type { OnboardingAnswer } from '~/modules/marketing/domain/marketing.types';

export type GetOnboardingReviewInput = {
  userId: string;
  sessionId: string;
};

export type GetOnboardingReviewOutput =
  | {
      success: true;
      answers: OnboardingAnswer[];
      directInstruction: string | null;
      status: string;
    }
  | {
      success: false;
      reason:
        | typeof FRANCHISEE_NOT_FOUND_REASON
        | typeof MARKETING_SESSION_NOT_FOUND_REASON
        | typeof MARKETING_SCOPE_FORBIDDEN_REASON;
    };

@Injectable()
export class GetOnboardingReviewUseCase extends AbstractUseCase<
  GetOnboardingReviewInput,
  GetOnboardingReviewOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly sessionRepository: MarketingOnboardingSessionRepository,
  ) {
    super();
  }

  async execute(
    input: GetOnboardingReviewInput,
  ): Promise<GetOnboardingReviewOutput> {
    const scope = await resolveMarketingFranchiseeScope(
      this.franchiseeRepository,
      input.userId,
    );

    if (!scope.success) {
      return scope;
    }

    const session = await this.sessionRepository.findById(input.sessionId);
    if (!session) {
      return { success: false, reason: MARKETING_SESSION_NOT_FOUND_REASON };
    }

    if (!assertFranchiseeScope(session.franchiseeId, scope.franchiseeId)) {
      return { success: false, reason: MARKETING_SCOPE_FORBIDDEN_REASON };
    }

    return {
      success: true,
      answers: session.answers,
      directInstruction: session.directInstruction,
      status: session.status,
    };
  }
}
