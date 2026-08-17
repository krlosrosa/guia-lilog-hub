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
import { resolveMarketingFranchiseeScope } from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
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
  MARKETING_AGENT_NOT_FOUND_REASON,
  MARKETING_AI_PROVIDER_BILLING_REASON,
  MARKETING_AI_PROVIDER_ERROR_REASON,
  MARKETING_QUOTA_EXCEEDED_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';
import type { OnboardingQuestion } from '~/modules/marketing/domain/marketing.types';

export type StartOnboardingSessionInput = {
  userId: string;
  agentKey: string;
};

export type StartOnboardingSessionOutput =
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
        | typeof MARKETING_AGENT_NOT_FOUND_REASON
        | typeof MARKETING_QUOTA_EXCEEDED_REASON
        | typeof MARKETING_AI_PROVIDER_ERROR_REASON
        | typeof MARKETING_AI_PROVIDER_BILLING_REASON;
    };

@Injectable()
export class StartOnboardingSessionUseCase extends AbstractUseCase<
  StartOnboardingSessionInput,
  StartOnboardingSessionOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly agentRepository: MarketingAgentRepository,
    private readonly agentVersionRepository: MarketingAgentVersionRepository,
    private readonly globalInstructionRepository: MarketingGlobalInstructionRepository,
    private readonly brandProfileRepository: MarketingBrandProfileRepository,
    private readonly sessionRepository: MarketingOnboardingSessionRepository,
    private readonly marketingInterviewService: MarketingInterviewService,
    private readonly quotaService: MarketingQuotaService,
  ) {
    super();
  }

  async execute(
    input: StartOnboardingSessionInput,
  ): Promise<StartOnboardingSessionOutput> {
    const scope = await resolveMarketingFranchiseeScope(
      this.franchiseeRepository,
      input.userId,
    );

    if (!scope.success) {
      return scope;
    }

    const agent = await this.agentRepository.findByKey(input.agentKey);
    if (!agent?.isActive) {
      return { success: false, reason: MARKETING_AGENT_NOT_FOUND_REASON };
    }

    const agentVersion = await this.agentVersionRepository.findActiveByAgentId(
      agent.id,
    );
    if (!agentVersion) {
      return { success: false, reason: MARKETING_AGENT_NOT_FOUND_REASON };
    }

    const quotaCheck = await this.quotaService.checkAndIncrement(
      scope.franchiseeId,
    );
    if (!quotaCheck.allowed) {
      return { success: false, reason: quotaCheck.reason };
    }

    const session = await this.sessionRepository.create({
      franchiseeId: scope.franchiseeId,
      agentId: agent.id,
      agentVersionId: agentVersion.id,
    });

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
        answers: [],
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

      await this.sessionRepository.update(session.id, { pendingQuestion: question });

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
      if (isValidOnboardingQuestion(question, input.interviewPolicy, input.answers)) {
        return question;
      }
    }

    return null;
  }
}
