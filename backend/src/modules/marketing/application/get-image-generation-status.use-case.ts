import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import {
  assertFranchiseeScope,
  resolveMarketingFranchiseeScope,
} from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
import { MarketingPostImageRepository } from '~/modules/marketing/domain/marketing-post-image-repository.port';
import { MarketingPostRepository } from '~/modules/marketing/domain/marketing-post-repository.port';
import {
  MARKETING_POST_NOT_FOUND_REASON,
  MARKETING_SCOPE_FORBIDDEN_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

export type GetImageGenerationStatusInput = {
  userId: string;
  postId: string;
};

export type GetImageGenerationStatusOutput =
  | {
      success: true;
      imageStatus: string;
      images: Array<{ url: string | null; aspectRatio: string; variationIndex: number }>;
    }
  | {
      success: false;
      reason:
        | typeof FRANCHISEE_NOT_FOUND_REASON
        | typeof MARKETING_POST_NOT_FOUND_REASON
        | typeof MARKETING_SCOPE_FORBIDDEN_REASON;
    };

@Injectable()
export class GetImageGenerationStatusUseCase extends AbstractUseCase<
  GetImageGenerationStatusInput,
  GetImageGenerationStatusOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly postRepository: MarketingPostRepository,
    private readonly postImageRepository: MarketingPostImageRepository,
    private readonly mediaStorage: MediaStoragePort,
  ) {
    super();
  }

  async execute(
    input: GetImageGenerationStatusInput,
  ): Promise<GetImageGenerationStatusOutput> {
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

    const images = await this.postImageRepository.listByPostId(post.id);

    return {
      success: true,
      imageStatus: post.imageStatus,
      images: images.map((image) => ({
        url: this.mediaStorage.getPublicUrl(image.storageKey),
        aspectRatio: image.aspectRatio,
        variationIndex: image.variationIndex,
      })),
    };
  }
}
