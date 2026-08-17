import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AiProviderError } from '~/core/ai/ai-provider.error';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { buildFranchiseeContext } from '~/modules/marketing/application/helpers/build-franchisee-context';
import { buildMarketingSystemPrompt } from '~/modules/marketing/application/helpers/build-marketing-system-prompt';
import { mapAiProviderError } from '~/modules/marketing/application/helpers/map-openai-provider-error';
import {
  isValidOnboardingQuestion,
  shouldEndInterview,
} from '~/modules/marketing/application/helpers/onboarding-session.helpers';
import {
  assertFranchiseeScope,
  resolveMarketingFranchiseeScope,
} from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
import { MarketingInterviewService } from '~/modules/marketing/application/services/marketing-interview.service';
import {
  MarketingAgentRepository,
  MarketingAgentVersionRepository,
} from '~/modules/marketing/domain/marketing-agent-repository.port';
import { MarketingBrandProfileRepository } from '~/modules/marketing/domain/marketing-brand-profile-repository.port';
import { MarketingGlobalInstructionRepository } from '~/modules/marketing/domain/marketing-global-instruction-repository.port';
import { MarketingOnboardingSessionRepository } from '~/modules/marketing/domain/marketing-onboarding-session-repository.port';
import {
  MARKETING_AI_PROVIDER_BILLING_REASON,
  MARKETING_AI_PROVIDER_ERROR_REASON,
  MARKETING_SCOPE_FORBIDDEN_REASON,
  MARKETING_SESSION_NOT_FOUND_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';
import type { OnboardingQuestion } from '~/modules/marketing/domain/marketing.types';
export type GetOnboardingSessionInput = {
  userId: string;
  sessionId: string;
};

export type GetOnboardingSessionOutput =
  | {
      success: true;
      sessionId: string;
      status: 'IN_PROGRESS' | 'READY';
      question: OnboardingQuestion | null;
    }
  | {
      success: false;
      reason:
        | typeof FRANCHISEE_NOT_FOUND_REASON
        | typeof MARKETING_SESSION_NOT_FOUND_REASON
        | typeof MARKETING_SCOPE_FORBIDDEN_REASON
        | typeof MARKETING_AI_PROVIDER_ERROR_REASON
        | typeof MARKETING_AI_PROVIDER_BILLING_REASON;
    };

@Injectable()
export class GetOnboardingSessionUseCase extends AbstractUseCase<
  GetOnboardingSessionInput,
  GetOnboardingSessionOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly sessionRepository: MarketingOnboardingSessionRepository,
    private readonly agentRepository: MarketingAgentRepository,
    private readonly agentVersionRepository: MarketingAgentVersionRepository,
    private readonly globalInstructionRepository: MarketingGlobalInstructionRepository,
    private readonly brandProfileRepository: MarketingBrandProfileRepository,
    private readonly marketingInterviewService: MarketingInterviewService,
  ) {
    super();
  }

  async execute(
    input: GetOnboardingSessionInput,
  ): Promise<GetOnboardingSessionOutput> {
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

    if (session.status !== 'IN_PROGRESS') {
      return {
        success: true,
        sessionId: session.id,
        status: 'READY',
        question: null,
      };
    }

    if (session.pendingQuestion) {
      return {
        success: true,
        sessionId: session.id,
        status: 'IN_PROGRESS',
        question: session.pendingQuestion,
      };
    }

    const agent = await this.agentRepository.findById(session.agentId);
    const agentVersion = await this.agentVersionRepository.findById(
      session.agentVersionId,
    );

    if (!agent || !agentVersion) {
      return { success: false, reason: MARKETING_SESSION_NOT_FOUND_REASON };
    }

    if (shouldEndInterview(agentVersion.interviewPolicy, session.answers)) {
      await this.sessionRepository.update(session.id, {
        status: 'READY',
        pendingQuestion: null,
      });
      return {
        success: true,
        sessionId: session.id,
        status: 'READY',
        question: null,
      };
    }

    const knownContext = await buildFranchiseeContext(
      this.franchiseeRepository,
      this.brandProfileRepository,
      scope.franchiseeId,
    );

    const globalInstructions =
      (await this.globalInstructionRepository.findActive())?.content ?? '';

    const systemPrompt = buildMarketingSystemPrompt({
      globalInstructions,
      agentInstructions: agentVersion.instructions,
      agentKey: agent.key,
    });

    try {
      const question = await this.generateValidQuestion({
        systemPrompt,
        interviewPolicy: agentVersion.interviewPolicy,
        answers: session.answers,
        knownContext,
      });

      if (!question) {
        await this.sessionRepository.update(session.id, {
          status: 'READY',
          pendingQuestion: null,
        });
        return {
          success: true,
          sessionId: session.id,
          status: 'READY',
          question: null,
        };
      }

      await this.sessionRepository.update(session.id, {
        pendingQuestion: question,
      });

      return {
        success: true,
        sessionId: session.id,
        status: 'IN_PROGRESS',
        question,
      };
    } catch (error) {
      if (error instanceof AiProviderError) {
        return { success: false, reason: mapAiProviderError(error) };
      }
      throw error;
    }
  }

  private async generateValidQuestion(input: {
    systemPrompt: string;
    interviewPolicy: import('~/modules/marketing/domain/marketing.types').InterviewPolicy;
    answers: import('~/modules/marketing/domain/marketing.types').OnboardingAnswer[];
    knownContext: import('~/modules/marketing/domain/marketing.types').FranchiseeContext;
  }): Promise<OnboardingQuestion | null> {
    if (shouldEndInterview(input.interviewPolicy, input.answers)) {
      return null;
    }

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const question = await this.marketingInterviewService.nextQuestion(input);
      if (
        isValidOnboardingQuestion(question, input.interviewPolicy, input.answers)
      ) {
        return question;
      }
    }

    return null;
  }
}
