import type {
  MarketingImageStatus,
  MarketingPostType,
} from '~/modules/marketing/domain/marketing.types';

export type MarketingPostRecord = {
  id: string;
  campaignId: string;
  franchiseeId: string;
  type: MarketingPostType;
  payload: Record<string, unknown>;
  imageStatus: MarketingImageStatus;
  createdAt: Date;
};

export abstract class MarketingPostRepository {
  abstract findById(id: string): Promise<MarketingPostRecord | null>;

  abstract listByCampaignId(campaignId: string): Promise<MarketingPostRecord[]>;

  abstract create(input: {
    campaignId: string;
    franchiseeId: string;
    type: MarketingPostType;
    payload: Record<string, unknown>;
    imageStatus?: MarketingImageStatus;
  }): Promise<MarketingPostRecord>;

  abstract updatePayload(
    id: string,
    payload: Record<string, unknown>,
  ): Promise<MarketingPostRecord>;

  abstract updateImageStatus(
    id: string,
    imageStatus: MarketingImageStatus,
  ): Promise<void>;

  abstract softDelete(id: string, franchiseeId: string): Promise<boolean>;
}
