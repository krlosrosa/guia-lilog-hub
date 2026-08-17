import { Injectable } from '@nestjs/common';
import type { z } from 'zod';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AiProviderError } from '~/core/ai/ai-provider.error';
import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { MarketingImageGenJobEnqueuer } from '~/core/queue/marketing-image-gen-job.enqueuer';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { buildMarketingSystemPrompt } from '~/modules/marketing/application/helpers/build-marketing-system-prompt';
import { extractImagePromptsFromPayload } from '~/modules/marketing/application/helpers/extract-image-prompts';
import { mapAiProviderError } from '~/modules/marketing/application/helpers/map-openai-provider-error';
import {
  isMultiPieceAgent,
  resolveAgentOutputZodSchema,
  resolvePostTypeForAgent,
} from '~/modules/marketing/application/helpers/resolve-agent-output-schema';
import {
  assertFranchiseeScope,
  resolveMarketingFranchiseeScope,
} from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
import { MarketingQuotaService } from '~/modules/marketing/application/services/marketing-quota.service';
import {
  MarketingAgentRepository,
  MarketingAgentVersionRepository,
} from '~/modules/marketing/domain/marketing-agent-repository.port';
import { MarketingBrandProfileRepository } from '~/modules/marketing/domain/marketing-brand-profile-repository.port';
import { MarketingCampaignRepository } from '~/modules/marketing/domain/marketing-campaign-repository.port';
import { MarketingGlobalInstructionRepository } from '~/modules/marketing/domain/marketing-global-instruction-repository.port';
import { MarketingOnboardingSessionRepository } from '~/modules/marketing/domain/marketing-onboarding-session-repository.port';
import { MarketingPostRepository } from '~/modules/marketing/domain/marketing-post-repository.port';
import { MarketingPostVersionRepository } from '~/modules/marketing/domain/marketing-post-version-repository.port';
import {
  MARKETING_AI_PROVIDER_BILLING_REASON,
  MARKETING_AI_PROVIDER_ERROR_REASON,
  MARKETING_INVALID_AI_OUTPUT_REASON,
  MARKETING_QUOTA_EXCEEDED_REASON,
  MARKETING_SCOPE_FORBIDDEN_REASON,
  MARKETING_SESSION_NOT_FOUND_REASON,
  MARKETING_SESSION_NOT_READY_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';
import type {
  FullCampaignOutput,
  MarketingPostType,
} from '~/modules/marketing/domain/marketing.types';
const MAX_SCHEMA_RETRIES = 2;

export type ConfirmAndGenerateContentInput = {
  userId: string;
  sessionId: string;
};

export type GeneratedPostDto = {
  id: string;
  type: MarketingPostType;
  payload: Record<string, unknown>;
  imageStatus: string;
};

export type ConfirmAndGenerateContentOutput =
  | {
      success: true;
      campaignId: string;
      title: string;
      concept: string | null;
      posts: GeneratedPostDto[];
    }
  | {
      success: false;
      reason:
        | typeof FRANCHISEE_NOT_FOUND_REASON
        | typeof MARKETING_SESSION_NOT_FOUND_REASON
        | typeof MARKETING_SCOPE_FORBIDDEN_REASON
        | typeof MARKETING_SESSION_NOT_READY_REASON
        | typeof MARKETING_QUOTA_EXCEEDED_REASON
        | typeof MARKETING_INVALID_AI_OUTPUT_REASON
        | typeof MARKETING_AI_PROVIDER_ERROR_REASON
        | typeof MARKETING_AI_PROVIDER_BILLING_REASON;
    };

@Injectable()
export class ConfirmAndGenerateContentUseCase extends AbstractUseCase<
  ConfirmAndGenerateContentInput,
  ConfirmAndGenerateContentOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly sessionRepository: MarketingOnboardingSessionRepository,
    private readonly agentRepository: MarketingAgentRepository,
    private readonly agentVersionRepository: MarketingAgentVersionRepository,
    private readonly globalInstructionRepository: MarketingGlobalInstructionRepository,
    private readonly brandProfileRepository: MarketingBrandProfileRepository,
    private readonly campaignRepository: MarketingCampaignRepository,
    private readonly postRepository: MarketingPostRepository,
    private readonly postVersionRepository: MarketingPostVersionRepository,
    private readonly aiTextProvider: AiTextProviderPort,
    private readonly quotaService: MarketingQuotaService,
    private readonly imageGenEnqueuer: MarketingImageGenJobEnqueuer,
  ) {
    super();
  }

  async execute(
    input: ConfirmAndGenerateContentInput,
  ): Promise<ConfirmAndGenerateContentOutput> {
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

    if (session.status !== 'READY' && session.status !== 'IN_PROGRESS') {
      if (session.status === 'CONFIRMED' && session.campaignId) {
        const posts = await this.postRepository.listByCampaignId(
          session.campaignId,
        );
        const campaign = await this.campaignRepository.findById(
          session.campaignId,
        );
        if (campaign) {
          return {
            success: true,
            campaignId: campaign.id,
            title: campaign.title,
            concept: campaign.concept,
            posts: posts.map((post) => ({
              id: post.id,
              type: post.type,
              payload: post.payload,
              imageStatus: post.imageStatus,
            })),
          };
        }
      }
      return { success: false, reason: MARKETING_SESSION_NOT_READY_REASON };
    }

    const agent = await this.agentRepository.findById(session.agentId);
    const agentVersion = await this.agentVersionRepository.findById(
      session.agentVersionId,
    );

    if (!agent || !agentVersion) {
      return { success: false, reason: MARKETING_SESSION_NOT_FOUND_REASON };
    }

    const quotaCheck = await this.quotaService.checkAndIncrement(
      scope.franchiseeId,
    );
    if (!quotaCheck.allowed) {
      return { success: false, reason: quotaCheck.reason };
    }

    const globalInstructions =
      (await this.globalInstructionRepository.findActive())?.content ?? '';

    const systemPrompt = buildMarketingSystemPrompt({
      globalInstructions,
      agentInstructions: agentVersion.instructions,
      agentKey: agent.key,
    });

    const outputSchema = resolveAgentOutputZodSchema(
      agent.key,
      agentVersion.outputSchema,
    );

    let generated: z.infer<typeof outputSchema> | null = null;

    try {
      for (let attempt = 0; attempt <= MAX_SCHEMA_RETRIES; attempt += 1) {
        const candidate = await this.aiTextProvider.generate({
          systemPrompt,
          briefing: session.answers,
          directInstruction: session.directInstruction,
          outputSchema,
        });

        const parsed = outputSchema.safeParse(candidate);
        if (parsed.success) {
          generated = parsed.data;
          break;
        }
      }
    } catch (error) {
      if (error instanceof AiProviderError) {
        return { success: false, reason: mapAiProviderError(error) };
      }
      throw error;
    }

    if (!generated) {
      return { success: false, reason: MARKETING_INVALID_AI_OUTPUT_REASON };
    }

    const brandProfile = await this.brandProfileRepository.findByFranchiseeId(
      scope.franchiseeId,
    );
    const palette = brandProfile?.palette ?? { colors: [] };

    if (isMultiPieceAgent(agentVersion.outputSchema)) {
      const campaignOutput = generated as FullCampaignOutput;
      const campaign = await this.campaignRepository.create({
        franchiseeId: scope.franchiseeId,
        agentId: agent.id,
        agentVersionId: agentVersion.id,
        title: campaignOutput.concept.slice(0, 255),
        concept: campaignOutput.concept,
        status: 'GENERATED',
      });

      const posts: GeneratedPostDto[] = [];

      for (const piece of campaignOutput.pieces) {
        const payload = {
          agent: campaignOutput.agent,
          agentVersionId: agentVersion.id,
          variations: piece.variations,
        };

        const post = await this.postRepository.create({
          campaignId: campaign.id,
          franchiseeId: scope.franchiseeId,
          type: piece.type,
          payload,
        });

        await this.postVersionRepository.create({
          postId: post.id,
          version: 1,
          payload,
        });

        const prompts = extractImagePromptsFromPayload(piece.type, payload);
        await this.imageGenEnqueuer.enqueue({
          postId: post.id,
          franchiseeId: scope.franchiseeId,
          prompts,
          palette,
        });

        posts.push({
          id: post.id,
          type: post.type,
          payload: post.payload,
          imageStatus: post.imageStatus,
        });
      }

      await this.sessionRepository.update(session.id, {
        status: 'CONFIRMED',
        campaignId: campaign.id,
      });

      return {
        success: true,
        campaignId: campaign.id,
        title: campaign.title,
        concept: campaign.concept,
        posts,
      };
    }

    const singlePayload = {
      ...(generated as Record<string, unknown>),
      agentVersionId: agentVersion.id,
    };

    const title =
      ((generated as { variations?: Array<{ caption?: string }> }).variations?.[0]
        ?.caption?.slice(0, 255)) ?? agent.displayName;

    const campaign = await this.campaignRepository.create({
      franchiseeId: scope.franchiseeId,
      agentId: agent.id,
      agentVersionId: agentVersion.id,
      title,
      concept: null,
      status: 'GENERATED',
    });

    const postType = resolvePostTypeForAgent(agent.key);
    const post = await this.postRepository.create({
      campaignId: campaign.id,
      franchiseeId: scope.franchiseeId,
      type: postType,
      payload: singlePayload,
    });

    await this.postVersionRepository.create({
      postId: post.id,
      version: 1,
      payload: singlePayload,
    });

    const prompts = extractImagePromptsFromPayload(postType, singlePayload);
    await this.imageGenEnqueuer.enqueue({
      postId: post.id,
      franchiseeId: scope.franchiseeId,
      prompts,
      palette,
    });

    await this.sessionRepository.update(session.id, {
      status: 'CONFIRMED',
      campaignId: campaign.id,
    });

    return {
      success: true,
      campaignId: campaign.id,
      title: campaign.title,
      concept: campaign.concept,
      posts: [
        {
          id: post.id,
          type: post.type,
          payload: post.payload,
          imageStatus: post.imageStatus,
        },
      ],
    };
  }
}
