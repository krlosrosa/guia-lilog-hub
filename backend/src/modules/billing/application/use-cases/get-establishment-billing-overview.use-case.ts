import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { BillingFacade } from '~/modules/billing/application/facades/billing.facade';
import type { EstablishmentBillingOverviewDto } from '~/modules/billing/domain/billing-status.types';
import { CatalogItemRepository } from '~/modules/billing/domain/catalog-item-repository.port';
import { Money } from '~/modules/billing/domain/money.vo';
import {
  ServicePurchaseRepository,
  SubscriptionRepository,
} from '~/modules/billing/domain/subscription-repository.port';
import type { Subscription } from '~/modules/billing/domain/subscription.entity';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';

export type GetEstablishmentBillingOverviewInput = EstablishmentScopedInput;

export type GetEstablishmentBillingOverviewOutput =
  | { success: true; overview: EstablishmentBillingOverviewDto }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON };

@Injectable()
export class GetEstablishmentBillingOverviewUseCase extends AbstractUseCase<
  GetEstablishmentBillingOverviewInput,
  GetEstablishmentBillingOverviewOutput
> {
  constructor(
    private readonly establishmentsFacade: EstablishmentsFacade,
    private readonly billingFacade: BillingFacade,
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly servicePurchaseRepository: ServicePurchaseRepository,
    private readonly catalogItemRepository: CatalogItemRepository,
  ) {
    super();
  }

  async execute(
    input: GetEstablishmentBillingOverviewInput,
  ): Promise<GetEstablishmentBillingOverviewOutput> {
    const resolved = await this.establishmentsFacade.resolveForOwner(input);

    if (!resolved.success) {
      return resolved;
    }

    const establishmentId = resolved.establishment.id;
    const [billingStatusMap, subscriptions, servicePurchases] =
      await Promise.all([
        this.billingFacade.getBillingStatus([establishmentId]),
        this.subscriptionRepository.findByEstablishmentId(establishmentId),
        this.servicePurchaseRepository.findByEstablishmentId(establishmentId),
      ]);

    const billingStatus = billingStatusMap.get(establishmentId);

    if (!billingStatus) {
      return { success: false, reason: ESTABLISHMENT_NOT_FOUND_REASON };
    }

    const baseSubscription = findBaseSubscription(subscriptions);
    const activeModules = await this.buildActiveModules(subscriptions);

    return {
      success: true,
      overview: {
        establishmentId,
        status: billingStatus.status,
        trialDaysRemaining: billingStatus.trialDaysRemaining,
        paidUntil: billingStatus.paidUntil,
        nextDueDate: billingStatus.nextDueDate,
        graceEndsAt: billingStatus.graceEndsAt,
        isVitrineEligible: billingStatus.isVitrineEligible,
        baseSubscriptionId:
          baseSubscription && !baseSubscription.isCanceled()
            ? baseSubscription.id
            : null,
        paymentMethod: {
          billingType: baseSubscription?.billingType ?? null,
          cardBrand: baseSubscription?.cardBrand ?? null,
          cardLast4: baseSubscription?.cardLast4 ?? null,
        },
        activeModules,
        servicePurchases: servicePurchases.map((purchase) => ({
          id: purchase.id,
          catalogItemId: purchase.catalogItemId,
          name: purchase.catalogItemName,
          price: Money.fromCents(purchase.priceCents).toDecimalBrl(),
          status: purchase.status,
          billingType: purchase.billingType,
        })),
      },
    };
  }

  private async buildActiveModules(subscriptions: Subscription[]) {
    const modules = subscriptions.filter(
      (subscription) =>
        subscription.kind === 'MODULE' && !subscription.isCanceled(),
    );
    const items = await Promise.all(
      modules.map(async (subscription) => {
        const catalogItemId = subscription.catalogItemId;

        if (!catalogItemId) {
          return null;
        }

        const catalogItem =
          await this.catalogItemRepository.findById(catalogItemId);

        return {
          subscriptionId: subscription.id,
          catalogItemId,
          name: catalogItem?.name ?? 'Módulo',
          contractedPrice: subscription.contractedPrice.toDecimalBrl(),
          nextDueDate: subscription.toDto().nextDueDate,
          billingType: subscription.billingType,
        };
      }),
    );

    return items.filter((item) => item !== null);
  }
}

function findBaseSubscription(
  subscriptions: Subscription[],
): Subscription | null {
  const baseSubscriptions = subscriptions.filter(
    (subscription) => subscription.kind === 'BASE',
  );

  const activeBase = baseSubscriptions.find(
    (subscription) => !subscription.isCanceled(),
  );

  if (activeBase) {
    return activeBase;
  }

  return (
    baseSubscriptions.sort(
      (left, right) => right.createdAt.getTime() - left.createdAt.getTime(),
    )[0] ?? null
  );
}
