import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { buildSubscriptionSplit } from '~/modules/billing/domain/services/billing-split.service';
import { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';
import { FranchiseesFacade } from '~/modules/franchisees/application/facades/franchisees.facade';

export interface SyncSubscriptionSplitsInput {
  cityIds: string[];
}

@Injectable()
export class SyncSubscriptionSplitsUseCase extends AbstractUseCase<
  SyncSubscriptionSplitsInput,
  void
> {
  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly franchiseesFacade: FranchiseesFacade,
    private readonly asaasProvider: AsaasProvider,
  ) {
    super();
  }

  async execute(input: SyncSubscriptionSplitsInput): Promise<void> {
    const uniqueCityIds = [...new Set(input.cityIds.filter(Boolean))];

    for (const cityId of uniqueCityIds) {
      await this.syncCity(cityId);
    }
  }

  private async syncCity(cityId: string): Promise<void> {
    const franchisee = await this.franchiseesFacade.findActiveByCity(cityId);
    const split = buildSubscriptionSplit(franchisee);

    if (!split?.length) {
      return;
    }

    const subscriptions =
      await this.subscriptionRepository.findBillableByCityId(cityId);

    for (const subscription of subscriptions) {
      await this.asaasProvider.updateSubscriptionSplit(
        subscription.asaasSubscriptionId,
        split,
      );
    }
  }
}
