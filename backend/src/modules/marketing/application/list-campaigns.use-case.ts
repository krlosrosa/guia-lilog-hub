import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import type { PaginatedResult } from '~/common/pagination/pagination';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { resolveMarketingFranchiseeScope } from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
import {
  MarketingCampaignRepository,
  type MarketingCampaignRecord,
} from '~/modules/marketing/domain/marketing-campaign-repository.port';

export type ListCampaignsInput = {
  userId: string;
  page: number;
  limit: number;
};

export type ListCampaignsOutput =
  | { success: true; result: PaginatedResult<MarketingCampaignRecord> }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON };

@Injectable()
export class ListCampaignsUseCase extends AbstractUseCase<
  ListCampaignsInput,
  ListCampaignsOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly campaignRepository: MarketingCampaignRepository,
  ) {
    super();
  }

  async execute(input: ListCampaignsInput): Promise<ListCampaignsOutput> {
    const scope = await resolveMarketingFranchiseeScope(
      this.franchiseeRepository,
      input.userId,
    );

    if (!scope.success) {
      return scope;
    }

    const result = await this.campaignRepository.list({
      franchiseeId: scope.franchiseeId,
      page: input.page,
      limit: input.limit,
    });

    return { success: true, result };
  }
}
