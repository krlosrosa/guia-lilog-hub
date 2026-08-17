import { Injectable, Logger } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { EstablishmentBillingContextLoader } from '~/modules/billing/application/services/establishment-billing-context.loader';
import {
  SyncEstablishmentBillingEligibilityInput,
  SyncEstablishmentBillingEligibilityOutput,
} from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.interface';
import { resolveEligibilityWindow } from '~/modules/billing/domain/services/billing-eligibility.service';
import {
  EstablishmentsFacade,
  type ApplyBillingEligibilityInput,
} from '~/modules/establishments/application/facades/establishments.facade';

@Injectable()
export class SyncEstablishmentBillingEligibilityUseCase extends AbstractUseCase<
  SyncEstablishmentBillingEligibilityInput,
  SyncEstablishmentBillingEligibilityOutput
> {
  private readonly logger = new Logger(
    SyncEstablishmentBillingEligibilityUseCase.name,
  );

  constructor(
    private readonly billingContextLoader: EstablishmentBillingContextLoader,
    private readonly establishmentsFacade: EstablishmentsFacade,
  ) {
    super();
  }

  async execute(
    input: SyncEstablishmentBillingEligibilityInput,
  ): Promise<SyncEstablishmentBillingEligibilityOutput> {
    const uniqueIds = [...new Set(input.establishmentIds)];

    if (uniqueIds.length === 0) {
      return { updatedCount: 0 };
    }

    const { snapshots, trialDays, referenceDate } =
      await this.billingContextLoader.load(uniqueIds);
    const rows: ApplyBillingEligibilityInput[] = [];

    for (const establishmentId of uniqueIds) {
      const snapshot = snapshots.get(establishmentId);

      if (!snapshot) {
        continue;
      }

      const window = resolveEligibilityWindow({
        establishmentCreatedAt: snapshot.context.createdAt,
        cityHasPrice: snapshot.cityHasPrice,
        trialDays,
        referenceDate,
        isActive: snapshot.context.isActive,
        isComplete: snapshot.context.isComplete,
        baseSubscription: snapshot.baseSubscription
          ? {
              status: snapshot.baseSubscription.status,
              paidUntil: snapshot.baseSubscription.paidUntil,
              graceEndsAt: snapshot.baseSubscription.graceEndsAt,
            }
          : null,
      });

      rows.push({
        establishmentId,
        status: window.status,
        eligible: window.eligible,
        eligibleUntil: window.eligibleUntil,
        source: input.source,
      });
    }

    const updatedCount =
      await this.establishmentsFacade.applyBillingEligibility(rows);

    return { updatedCount };
  }

  async executeSafely(
    input: SyncEstablishmentBillingEligibilityInput,
  ): Promise<void> {
    try {
      await this.execute(input);
    } catch (error) {
      this.logger.warn(
        JSON.stringify({
          event: 'establishment_billing_eligibility_sync_failed',
          establishmentIds: input.establishmentIds,
          source: input.source,
          error: error instanceof Error ? error.message : 'Unknown error',
        }),
      );
    }
  }
}
