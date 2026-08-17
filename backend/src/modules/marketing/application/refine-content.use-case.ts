import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AiProviderError } from '~/core/ai/ai-provider.error';
import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { MarketingImageGenJobEnqueuer } from '~/core/queue/marketing-image-gen-job.enqueuer';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { buildMarketingSystemPrompt } from '~/modules/marketing/application/helpers/build-marketing-system-prompt';
import { extractImagePromptsFromPayload } from '~/modules/marketing/application/helpers/extract-image-prompts';
import { mapAiProviderError } from '~/modules/marketing/application/helpers/map-openai-provider-error';
import { resolveAgentOutputZodSchema } from '~/modules/marketing/application/helpers/resolve-agent-output-schema';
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
import { MarketingPostRepository } from '~/modules/marketing/domain/marketing-post-repository.port';
import { MarketingPostVersionRepository } from '~/modules/marketing/domain/marketing-post-version-repository.port';
import {
  MARKETING_AI_PROVIDER_BILLING_REASON,
  MARKETING_AI_PROVIDER_ERROR_REASON,
  MARKETING_INVALID_AI_OUTPUT_REASON,
  MARKETING_OUT_OF_SCOPE_REASON,
  MARKETING_POST_NOT_FOUND_REASON,
  MARKETING_QUOTA_EXCEEDED_REASON,
  MARKETING_SCOPE_FORBIDDEN_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';
const MAX_SCHEMA_RETRIES = 2;
const OUT_OF_SCOPE_PATTERNS = [
  /fora do escopo/i,
  /não posso ajudar com isso/i,
  /fora do objetivo/i,
  /redirecion/i,
];

export type RefineContentInput = {
  userId: string;
  postId: string;
  instruction: string;
};

export type RefineContentOutput =
  | {
      success: true;
      postId: string;
      version: number;
      payload: Record<string, unknown>;
      imageStatus: string;
      outOfScopeMessage?: string;
    }
  | {
      success: false;
      reason:
        | typeof FRANCHISEE_NOT_FOUND_REASON
        | typeof MARKETING_POST_NOT_FOUND_REASON
        | typeof MARKETING_SCOPE_FORBIDDEN_REASON
        | typeof MARKETING_QUOTA_EXCEEDED_REASON
        | typeof MARKETING_INVALID_AI_OUTPUT_REASON
        | typeof MARKETING_AI_PROVIDER_ERROR_REASON
        | typeof MARKETING_AI_PROVIDER_BILLING_REASON
        | typeof MARKETING_OUT_OF_SCOPE_REASON;
    };

@Injectable()
export class RefineContentUseCase extends AbstractUseCase<
  RefineContentInput,
  RefineContentOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly postRepository: MarketingPostRepository,
    private readonly postVersionRepository: MarketingPostVersionRepository,
    private readonly campaignRepository: MarketingCampaignRepository,
    private readonly agentRepository: MarketingAgentRepository,
    private readonly agentVersionRepository: MarketingAgentVersionRepository,
    private readonly globalInstructionRepository: MarketingGlobalInstructionRepository,
    private readonly brandProfileRepository: MarketingBrandProfileRepository,
    private readonly aiTextProvider: AiTextProviderPort,
    private readonly quotaService: MarketingQuotaService,
    private readonly imageGenEnqueuer: MarketingImageGenJobEnqueuer,
  ) {
    super();
  }

  async execute(input: RefineContentInput): Promise<RefineContentOutput> {
    const scope = await resolveMarketingFranchiseeScope(
      this.franchiseeRepository,
      input.userId,
    );

    if (!scope.success) {
      return scope;
    }

    const post = await this.postRepository.findById(input.postId);
    if (!post) {
      return { success: false, reason: MARKETING_POST_NOT_FOUND_REASON };
    }

    if (!assertFranchiseeScope(post.franchiseeId, scope.franchiseeId)) {
      return { success: false, reason: MARKETING_SCOPE_FORBIDDEN_REASON };
    }

    if (OUT_OF_SCOPE_PATTERNS.some((pattern) => pattern.test(input.instruction))) {
      return {
        success: false,
        reason: MARKETING_OUT_OF_SCOPE_REASON,
      };
    }

    const campaign = await this.campaignRepository.findById(post.campaignId);
    if (!campaign) {
      return { success: false, reason: MARKETING_POST_NOT_FOUND_REASON };
    }

    const agent = await this.agentRepository.findById(campaign.agentId);
    const agentVersion = await this.agentVersionRepository.findById(
      campaign.agentVersionId,
    );

    if (!agent || !agentVersion) {
      return { success: false, reason: MARKETING_POST_NOT_FOUND_REASON };
    }

    const quotaCheck = await this.quotaService.checkAndIncrement(
      scope.franchiseeId,
    );
    if (!quotaCheck.allowed) {
      return { success: false, reason: quotaCheck.reason };
    }

    const globalInstructions =
      (await this.globalInstructionRepository.findActive())?.content ?? '';

    const systemPrompt = [
      buildMarketingSystemPrompt({
        globalInstructions,
        agentInstructions: agentVersion.instructions,
        agentKey: agent.key,
      }),
      'Refine the existing content based on the user instruction. Stay within the agent scope.',
      `Current payload: ${JSON.stringify(post.payload)}`,
    ].join('\n\n');

    const outputSchema = resolveAgentOutputZodSchema(
      agent.key,
      agentVersion.outputSchema,
    );

    let refined: Record<string, unknown> | null = null;

    try {
      for (let attempt = 0; attempt <= MAX_SCHEMA_RETRIES; attempt += 1) {
        const candidate = await this.aiTextProvider.generate({
          systemPrompt,
          briefing: [],
          directInstruction: input.instruction,
          outputSchema,
        });

        const parsed = outputSchema.safeParse(candidate);
        if (parsed.success) {
          refined = {
            ...(parsed.data as Record<string, unknown>),
            agentVersionId: agentVersion.id,
          };
          break;
        }
      }
    } catch (error) {
      if (error instanceof AiProviderError) {
        return { success: false, reason: mapAiProviderError(error) };
      }
      throw error;
    }

    if (!refined) {
      return { success: false, reason: MARKETING_INVALID_AI_OUTPUT_REASON };
    }

    const latestVersion =
      await this.postVersionRepository.getLatestVersionNumber(post.id);
    const nextVersion = latestVersion + 1;

    await this.postVersionRepository.create({
      postId: post.id,
      version: nextVersion,
      payload: refined,
    });

    const updatedPost = await this.postRepository.updatePayload(
      post.id,
      refined,
    );

    const brandProfile = await this.brandProfileRepository.findByFranchiseeId(
      scope.franchiseeId,
    );
    const palette = brandProfile?.palette ?? { colors: [] };

    const prompts = extractImagePromptsFromPayload(post.type, refined);
    await this.imageGenEnqueuer.enqueue({
      postId: post.id,
      franchiseeId: scope.franchiseeId,
      prompts,
      palette,
    });

    return {
      success: true,
      postId: updatedPost.id,
      version: nextVersion,
      payload: updatedPost.payload,
      imageStatus: updatedPost.imageStatus,
    };
  }
}
