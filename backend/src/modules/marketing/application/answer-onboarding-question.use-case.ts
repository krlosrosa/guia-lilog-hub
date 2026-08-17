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
  truncateAnswersFromSlot,
} from '~/modules/marketing/application/helpers/onboarding-session.helpers';
import {
  assertFranchiseeScope,
  resolveMarketingFranchiseeScope,
} from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
import { MarketingInterviewService } from '~/modules/marketing/application/services/marketing-interview.service';
import { MarketingQuotaService } from '~/modules/marketing/application/services/marketing-quota.service';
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
  MARKETING_QUOTA_EXCEEDED_REASON,
  MARKETING_SCOPE_FORBIDDEN_REASON,
  MARKETING_SESSION_NOT_FOUND_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';
import type {
  OnboardingAnswer,
  OnboardingQuestion,
} from '~/modules/marketing/domain/marketing.types';
export type AnswerOnboardingQuestionInput = {
  userId: string;
  sessionId: string;
  answer: OnboardingAnswer;
};

export type AnswerOnboardingQuestionOutput =
  | {
      success: true;
      status: 'IN_PROGRESS' | 'READY';
      question: OnboardingQuestion | null;
    }
  | {
      success: false;
      reason:
        | typeof FRANCHISEE_NOT_FOUND_REASON
        | typeof MARKETING_SESSION_NOT_FOUND_REASON
        | typeof MARKETING_SCOPE_FORBIDDEN_REASON
        | typeof MARKETING_QUOTA_EXCEEDED_REASON
        | typeof MARKETING_AI_PROVIDER_ERROR_REASON
        | typeof MARKETING_AI_PROVIDER_BILLING_REASON;
    };

@Injectable()
export class AnswerOnboardingQuestionUseCase extends AbstractUseCase<
  AnswerOnboardingQuestionInput,
  AnswerOnboardingQuestionOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly sessionRepository: MarketingOnboardingSessionRepository,
    private readonly agentRepository: MarketingAgentRepository,
    private readonly agentVersionRepository: MarketingAgentVersionRepository,
    private readonly globalInstructionRepository: MarketingGlobalInstructionRepository,
    private readonly brandProfileRepository: MarketingBrandProfileRepository,
    private readonly marketingInterviewService: MarketingInterviewService,
    private readonly quotaService: MarketingQuotaService,
  ) {
    super();
  }

  async execute(
    input: AnswerOnboardingQuestionInput,
  ): Promise<AnswerOnboardingQuestionOutput> {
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
        status: session.status === 'READY' ? 'READY' : 'READY',
        question: null,
      };
    }

    const truncated = truncateAnswersFromSlot(session.answers, input.answer.slot);
    const answers = [...truncated, input.answer];

    const agent = await this.agentRepository.findById(session.agentId);
    const agentVersion = await this.agentVersionRepository.findById(
      session.agentVersionId,
    );

    if (!agent || !agentVersion) {
      return { success: false, reason: MARKETING_SESSION_NOT_FOUND_REASON };
    }

    if (shouldEndInterview(agentVersion.interviewPolicy, answers)) {
      await this.sessionRepository.update(session.id, {
        answers,
        status: 'READY',
        pendingQuestion: null,
      });
      return { success: true, status: 'READY', question: null };
    }

    const quotaCheck = await this.quotaService.checkAndIncrement(
      scope.franchiseeId,
    );
    if (!quotaCheck.allowed) {
      return { success: false, reason: quotaCheck.reason };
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
      let question: OnboardingQuestion | null = null;

      for (let attempt = 0; attempt < 2; attempt += 1) {
        const candidate = await this.marketingInterviewService.nextQuestion({
          systemPrompt,
          interviewPolicy: agentVersion.interviewPolicy,
          answers,
          knownContext,
        });

        if (
          isValidOnboardingQuestion(
            candidate,
            agentVersion.interviewPolicy,
            answers,
          )
        ) {
          question = candidate;
          break;
        }
      }

      if (!question || question.isLastQuestion) {
        await this.sessionRepository.update(session.id, {
          answers,
          status: 'READY',
          pendingQuestion: null,
        });
        return { success: true, status: 'READY', question: null };
      }

      await this.sessionRepository.update(session.id, {
        answers,
        pendingQuestion: question,
      });
      return { success: true, status: 'IN_PROGRESS', question };
    } catch (error) {
      if (error instanceof AiProviderError) {
        await this.sessionRepository.update(session.id, {
          answers,
          status: 'READY',
          pendingQuestion: null,
        });
        return { success: false, reason: mapAiProviderError(error) };
      }

      throw error;
    }
  }
}
