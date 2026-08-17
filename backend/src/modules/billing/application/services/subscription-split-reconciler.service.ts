import { Injectable } from '@nestjs/common';

import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { buildSubscriptionSplit } from '~/modules/billing/domain/services/billing-split.service';
import { FranchiseesFacade } from '~/modules/franchisees/application/facades/franchisees.facade';

export interface SubscriptionSplitReconcileInput {
  asaasSubscriptionId: string;
  cityId: string;
}

@Injectable()
export class SubscriptionSplitReconciler {
  constructor(
    private readonly franchiseesFacade: FranchiseesFacade,
    private readonly asaasProvider: AsaasProvider,
  ) {}

  async reconcile(input: SubscriptionSplitReconcileInput): Promise<void> {
    const franchisee = await this.franchiseesFacade.findActiveByCity(
      input.cityId,
    );
    const split = buildSubscriptionSplit(franchisee);

    if (!split?.length) {
      return;
    }

    await this.asaasProvider.updateSubscriptionSplit(
      input.asaasSubscriptionId,
      split,
    );
  }
}
