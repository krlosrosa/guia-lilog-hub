import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { resolveMarketingFranchiseeScope } from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
import {
  MarketingBrandProfileRepository,
  type MarketingBrandProfileRecord,
} from '~/modules/marketing/domain/marketing-brand-profile-repository.port';

export type GetBrandProfileInput = { userId: string };

export type GetBrandProfileOutput =
  | { success: true; profile: MarketingBrandProfileRecord | null }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON };

@Injectable()
export class GetBrandProfileUseCase extends AbstractUseCase<
  GetBrandProfileInput,
  GetBrandProfileOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly brandProfileRepository: MarketingBrandProfileRepository,
  ) {
    super();
  }

  async execute(input: GetBrandProfileInput): Promise<GetBrandProfileOutput> {
    const scope = await resolveMarketingFranchiseeScope(
      this.franchiseeRepository,
      input.userId,
    );

    if (!scope.success) {
      return scope;
    }

    const profile = await this.brandProfileRepository.findByFranchiseeId(
      scope.franchiseeId,
    );

    return { success: true, profile };
  }
}
