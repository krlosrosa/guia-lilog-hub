import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import {
  assertFranchiseeScope,
  resolveMarketingFranchiseeScope,
} from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
import { MarketingCampaignRepository } from '~/modules/marketing/domain/marketing-campaign-repository.port';
import { MarketingPostImageRepository } from '~/modules/marketing/domain/marketing-post-image-repository.port';
import { MarketingPostRepository } from '~/modules/marketing/domain/marketing-post-repository.port';
import { MarketingPostVersionRepository } from '~/modules/marketing/domain/marketing-post-version-repository.port';
import {
  MARKETING_CAMPAIGN_NOT_FOUND_REASON,
  MARKETING_SCOPE_FORBIDDEN_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

export type GetCampaignInput = {
  userId: string;
  campaignId: string;
};

export type CampaignPostDetail = {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  imageStatus: string;
  versions: Array<{ version: number; payload: Record<string, unknown> }>;
  images: Array<{ url: string | null; aspectRatio: string; variationIndex: number }>;
};

export type GetCampaignOutput =
  | {
      success: true;
      campaign: {
        id: string;
        title: string;
        concept: string | null;
        status: string;
        agentId: string;
        agentVersionId: string;
        createdAt: Date;
        posts: CampaignPostDetail[];
      };
    }
  | {
      success: false;
      reason:
        | typeof FRANCHISEE_NOT_FOUND_REASON
        | typeof MARKETING_CAMPAIGN_NOT_FOUND_REASON
        | typeof MARKETING_SCOPE_FORBIDDEN_REASON;
    };

@Injectable()
export class GetCampaignUseCase extends AbstractUseCase<
  GetCampaignInput,
  GetCampaignOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly campaignRepository: MarketingCampaignRepository,
    private readonly postRepository: MarketingPostRepository,
    private readonly postVersionRepository: MarketingPostVersionRepository,
    private readonly postImageRepository: MarketingPostImageRepository,
    private readonly mediaStorage: MediaStoragePort,
  ) {
    super();
  }

  async execute(input: GetCampaignInput): Promise<GetCampaignOutput> {
    const scope = await resolveMarketingFranchiseeScope(
      this.franchiseeRepository,
      input.userId,
    );

    if (!scope.success) {
      return scope;
    }

    const campaign = await this.campaignRepository.findById(input.campaignId);
    if (!campaign) {
      return { success: false, reason: MARKETING_CAMPAIGN_NOT_FOUND_REASON };
    }

    if (!assertFranchiseeScope(campaign.franchiseeId, scope.franchiseeId)) {
      return { success: false, reason: MARKETING_SCOPE_FORBIDDEN_REASON };
    }

    const posts = await this.postRepository.listByCampaignId(campaign.id);
    const postDetails: CampaignPostDetail[] = [];

    for (const post of posts) {
      const versions = await this.postVersionRepository.listByPostId(post.id);
      const images = await this.postImageRepository.listByPostId(post.id);

      postDetails.push({
        id: post.id,
        type: post.type,
        payload: post.payload,
        imageStatus: post.imageStatus,
        versions: versions.map((version) => ({
          version: version.version,
          payload: version.payload,
        })),
        images: images.map((image) => ({
          url: this.mediaStorage.getPublicUrl(image.storageKey),
          aspectRatio: image.aspectRatio,
          variationIndex: image.variationIndex,
        })),
      });
    }

    return {
      success: true,
      campaign: {
        id: campaign.id,
        title: campaign.title,
        concept: campaign.concept,
        status: campaign.status,
        agentId: campaign.agentId,
        agentVersionId: campaign.agentVersionId,
        createdAt: campaign.createdAt,
        posts: postDetails,
      },
    };
  }
}
