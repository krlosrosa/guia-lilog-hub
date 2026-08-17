import type { PaginatedResult } from '~/common/pagination/pagination';

export type MarketingCampaignRecord = {
  id: string;
  franchiseeId: string;
  agentId: string;
  agentVersionId: string;
  title: string;
  concept: string | null;
  status: 'DRAFT' | 'GENERATED';
  createdAt: Date;
};

export type ListMarketingCampaignsQuery = {
  franchiseeId: string;
  page: number;
  limit: number;
};

export abstract class MarketingCampaignRepository {
  abstract list(
    query: ListMarketingCampaignsQuery,
  ): Promise<PaginatedResult<MarketingCampaignRecord>>;

  abstract findById(id: string): Promise<MarketingCampaignRecord | null>;

  abstract create(input: {
    franchiseeId: string;
    agentId: string;
    agentVersionId: string;
    title: string;
    concept: string | null;
    status: 'DRAFT' | 'GENERATED';
  }): Promise<MarketingCampaignRecord>;

  abstract softDelete(id: string, franchiseeId: string): Promise<boolean>;
}
