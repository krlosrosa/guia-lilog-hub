import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { MarketingImageGenJobEnqueuer } from '~/core/queue/marketing-image-gen-job.enqueuer';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { extractImagePromptsFromPayload } from '~/modules/marketing/application/helpers/extract-image-prompts';
import {
  assertFranchiseeScope,
  resolveMarketingFranchiseeScope,
} from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
import { MarketingBrandProfileRepository } from '~/modules/marketing/domain/marketing-brand-profile-repository.port';
import { MarketingPostRepository } from '~/modules/marketing/domain/marketing-post-repository.port';
import {
  MARKETING_INVALID_AI_OUTPUT_REASON,
  MARKETING_POST_NOT_FOUND_REASON,
  MARKETING_SCOPE_FORBIDDEN_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';

export type RetryPostImageGenerationInput = {
  userId: string;
  postId: string;
};

export type RetryPostImageGenerationOutput =
  | {
      success: true;
      postId: string;
      imageStatus: 'PENDING';
    }
  | {
      success: false;
      reason:
        | typeof FRANCHISEE_NOT_FOUND_REASON
        | typeof MARKETING_POST_NOT_FOUND_REASON
        | typeof MARKETING_SCOPE_FORBIDDEN_REASON
        | typeof MARKETING_INVALID_AI_OUTPUT_REASON;
    };

@Injectable()
export class RetryPostImageGenerationUseCase extends AbstractUseCase<
  RetryPostImageGenerationInput,
  RetryPostImageGenerationOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly postRepository: MarketingPostRepository,
    private readonly brandProfileRepository: MarketingBrandProfileRepository,
    private readonly imageGenEnqueuer: MarketingImageGenJobEnqueuer,
  ) {
    super();
  }

  async execute(
    input: RetryPostImageGenerationInput,
  ): Promise<RetryPostImageGenerationOutput> {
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

    const prompts = extractImagePromptsFromPayload(post.type, post.payload);
    if (prompts.length === 0) {
      return { success: false, reason: MARKETING_INVALID_AI_OUTPUT_REASON };
    }

    const brandProfile = await this.brandProfileRepository.findByFranchiseeId(
      scope.franchiseeId,
    );
    const palette = brandProfile?.palette ?? { colors: [] };

    await this.postRepository.updateImageStatus(post.id, 'PENDING');
    await this.imageGenEnqueuer.enqueue({
      postId: post.id,
      franchiseeId: scope.franchiseeId,
      prompts,
      palette,
    });

    return {
      success: true,
      postId: post.id,
      imageStatus: 'PENDING',
    };
  }
}
