import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { resolveMarketingFranchiseeScope } from '~/modules/marketing/application/helpers/resolve-marketing-franchisee-scope';
import { MarketingPostRepository } from '~/modules/marketing/domain/marketing-post-repository.port';
import { MARKETING_POST_NOT_FOUND_REASON } from '~/modules/marketing/domain/marketing-reason-codes';

export type DeletePostInput = {
  userId: string;
  postId: string;
};

export type DeletePostOutput =
  | { success: true }
  | {
      success: false;
      reason:
        | typeof FRANCHISEE_NOT_FOUND_REASON
        | typeof MARKETING_POST_NOT_FOUND_REASON;
    };

@Injectable()
export class DeletePostUseCase extends AbstractUseCase<
  DeletePostInput,
  DeletePostOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly postRepository: MarketingPostRepository,
  ) {
    super();
  }

  async execute(input: DeletePostInput): Promise<DeletePostOutput> {
    const scope = await resolveMarketingFranchiseeScope(
      this.franchiseeRepository,
      input.userId,
    );

    if (!scope.success) {
      return scope;
    }

    const deleted = await this.postRepository.softDelete(
      input.postId,
      scope.franchiseeId,
    );

    if (!deleted) {
      return { success: false, reason: MARKETING_POST_NOT_FOUND_REASON };
    }

    return { success: true };
  }
}
