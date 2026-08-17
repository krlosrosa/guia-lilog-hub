import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { resolveMarketingFranchiseeScope } from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
import {
  MarketingBrandProfileRepository,
  type MarketingBrandProfileRecord,
} from '~/modules/marketing/domain/marketing-brand-profile-repository.port';
import type { BrandPalette } from '~/modules/marketing/domain/marketing.types';

export type SaveBrandProfileInput = {
  userId: string;
  palette: BrandPalette;
  brandName: string | null;
};

export type SaveBrandProfileOutput =
  | { success: true; profile: MarketingBrandProfileRecord }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON };

@Injectable()
export class SaveBrandProfileUseCase extends AbstractUseCase<
  SaveBrandProfileInput,
  SaveBrandProfileOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly brandProfileRepository: MarketingBrandProfileRepository,
  ) {
    super();
  }

  async execute(input: SaveBrandProfileInput): Promise<SaveBrandProfileOutput> {
    const scope = await resolveMarketingFranchiseeScope(
      this.franchiseeRepository,
      input.userId,
    );

    if (!scope.success) {
      return scope;
    }

    const profile = await this.brandProfileRepository.upsert({
      franchiseeId: scope.franchiseeId,
      palette: input.palette,
      brandName: input.brandName,
    });

    return { success: true, profile };
  }
}
