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

export type PatchOnboardingReviewInput = {
  userId: string;
  sessionId: string;
  answers?: OnboardingAnswer[];
  directInstruction?: string | null;
};

export type PatchOnboardingReviewOutput =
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
export class PatchOnboardingReviewUseCase extends AbstractUseCase<
  PatchOnboardingReviewInput,
  PatchOnboardingReviewOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly sessionRepository: MarketingOnboardingSessionRepository,
  ) {
    super();
  }

  async execute(
    input: PatchOnboardingReviewInput,
  ): Promise<PatchOnboardingReviewOutput> {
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

    const updated = await this.sessionRepository.update(session.id, {
      answers: input.answers ?? session.answers,
      directInstruction:
        input.directInstruction !== undefined
          ? input.directInstruction
          : session.directInstruction,
      status: session.status === 'IN_PROGRESS' ? 'READY' : session.status,
    });

    return {
      success: true,
      answers: updated.answers,
      directInstruction: updated.directInstruction,
      status: updated.status,
    };
  }
}
