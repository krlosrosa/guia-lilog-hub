import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { resolveMarketingFranchiseeScope } from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
import { MarketingCampaignRepository } from '~/modules/marketing/domain/marketing-campaign-repository.port';
import { MARKETING_CAMPAIGN_NOT_FOUND_REASON } from '~/modules/marketing/domain/marketing-reason-codes';

export type DeleteCampaignInput = {
  userId: string;
  campaignId: string;
};

export type DeleteCampaignOutput =
  | { success: true }
  | {
      success: false;
      reason:
        | typeof FRANCHISEE_NOT_FOUND_REASON
        | typeof MARKETING_CAMPAIGN_NOT_FOUND_REASON;
    };

@Injectable()
export class DeleteCampaignUseCase extends AbstractUseCase<
  DeleteCampaignInput,
  DeleteCampaignOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly campaignRepository: MarketingCampaignRepository,
  ) {
    super();
  }

  async execute(input: DeleteCampaignInput): Promise<DeleteCampaignOutput> {
    const scope = await resolveMarketingFranchiseeScope(
      this.franchiseeRepository,
      input.userId,
    );

    if (!scope.success) {
      return scope;
    }

    const deleted = await this.campaignRepository.softDelete(
      input.campaignId,
      scope.franchiseeId,
    );

    if (!deleted) {
      return { success: false, reason: MARKETING_CAMPAIGN_NOT_FOUND_REASON };
    }

    return { success: true };
  }
}
