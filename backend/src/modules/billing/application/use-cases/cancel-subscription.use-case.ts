import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { mapAsaasProviderError } from '~/modules/billing/application/helpers/map-asaas-provider-error';
import { SyncEstablishmentBillingEligibilityUseCase } from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.use-case';
import {
  SUBSCRIPTION_FORBIDDEN_REASON,
  SUBSCRIPTION_NOT_FOUND_REASON,
  type AsaasFailureReason,
} from '~/modules/billing/domain/billing-reason-codes';
import { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';
import type { ISubscriptionDto } from '~/modules/billing/domain/subscription.entity';
import type { EstablishmentTenantContext } from '~/modules/establishments/application/establishment-tenant.types';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';

export interface CancelSubscriptionInput extends EstablishmentTenantContext {
  subscriptionId: string;
  reason?: string | null;
  notes?: string | null;
}

export interface CancelSubscriptionResultDto {
  subscription: ISubscriptionDto;
  canceledModuleSubscriptionIds: string[];
}

export type CancelSubscriptionOutput =
  | { success: true; result: CancelSubscriptionResultDto }
  | { success: false; reason: typeof SUBSCRIPTION_NOT_FOUND_REASON }
  | { success: false; reason: typeof SUBSCRIPTION_FORBIDDEN_REASON }
  | { success: false; reason: AsaasFailureReason };

@Injectable()
export class CancelSubscriptionUseCase extends AbstractUseCase<
  CancelSubscriptionInput,
  CancelSubscriptionOutput
> {
  constructor(
    private readonly establishmentsFacade: EstablishmentsFacade,
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly asaasProvider: AsaasProvider,
    private readonly syncEstablishmentBillingEligibilityUseCase: SyncEstablishmentBillingEligibilityUseCase,
  ) {
    super();
  }

  async execute(
    input: CancelSubscriptionInput,
  ): Promise<CancelSubscriptionOutput> {
    const subscription = await this.subscriptionRepository.findById(
      input.subscriptionId,
    );

    if (!subscription || subscription.isCanceled()) {
      return { success: false, reason: SUBSCRIPTION_NOT_FOUND_REASON };
    }

    const resolved = await this.establishmentsFacade.resolveForOwner({
      ownerId: input.ownerId,
      cityId: input.cityId,
      establishmentId: subscription.establishmentId,
    });

    if (!resolved.success) {
      return { success: false, reason: SUBSCRIPTION_FORBIDDEN_REASON };
    }

    const paidUntil = subscription.nextDueDate;

    try {
      await this.asaasProvider.cancelSubscription(
        subscription.asaasSubscriptionId,
      );
    } catch (error) {
      return { success: false, reason: mapAsaasProviderError(error) };
    }

    subscription.cancel(paidUntil, input.reason, input.notes);
    await this.subscriptionRepository.save(subscription);

    const canceledModuleSubscriptionIds: string[] = [];

    if (subscription.kind === 'BASE') {
      const establishmentSubscriptions =
        await this.subscriptionRepository.findByEstablishmentId(
          subscription.establishmentId,
        );

      for (const moduleSubscription of establishmentSubscriptions) {
        if (
          moduleSubscription.kind !== 'MODULE' ||
          moduleSubscription.isCanceled()
        ) {
          continue;
        }

        try {
          await this.asaasProvider.cancelSubscription(
            moduleSubscription.asaasSubscriptionId,
          );
        } catch (error) {
          return { success: false, reason: mapAsaasProviderError(error) };
        }

        moduleSubscription.cancel(moduleSubscription.nextDueDate);
        await this.subscriptionRepository.save(moduleSubscription);
        canceledModuleSubscriptionIds.push(moduleSubscription.id);
      }
    }

    await this.syncEstablishmentBillingEligibilityUseCase.executeSafely({
      establishmentIds: [subscription.establishmentId],
      source: 'RECONCILIATION',
    });

    return {
      success: true,
      result: {
        subscription: subscription.toDto(),
        canceledModuleSubscriptionIds,
      },
    };
  }
}
