import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { FranchiseesFacade } from '~/modules/franchisees/application/facades/franchisees.facade';
import type { FranchiseeWalletPendencyDto } from '~/modules/franchisees/domain/franchisee-repository.port';

@Injectable()
export class ListWalletPendenciesUseCase extends AbstractUseCase<
  void,
  { items: FranchiseeWalletPendencyDto[] }
> {
  constructor(private readonly franchiseesFacade: FranchiseesFacade) {
    super();
  }

  async execute(): Promise<{ items: FranchiseeWalletPendencyDto[] }> {
    const items = await this.franchiseesFacade.listActiveWithoutWallet();
    return { items };
  }
}
