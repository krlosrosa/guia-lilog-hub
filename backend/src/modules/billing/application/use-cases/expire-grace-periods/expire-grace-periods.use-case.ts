import { Injectable, Logger } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { SyncEstablishmentBillingEligibilityUseCase } from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.use-case';
import { startOfUtcDay } from '~/modules/billing/domain/services/billing-status.service';
import { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';

export interface ExpireGracePeriodsInput {
  referenceDate?: Date;
}

export interface ExpireGracePeriodsOutput {
  suspendedCount: number;
  syncedEstablishmentCount: number;
}

export function isGracePeriodExpired(
  graceEndsAt: Date,
  asOfDate: Date,
): boolean {
  return startOfUtcDay(graceEndsAt) < startOfUtcDay(asOfDate);
}

@Injectable()
export class ExpireGracePeriodsUseCase extends AbstractUseCase<
  ExpireGracePeriodsInput,
  ExpireGracePeriodsOutput
> {
  private readonly logger = new Logger(ExpireGracePeriodsUseCase.name);

  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly syncEstablishmentBillingEligibilityUseCase: SyncEstablishmentBillingEligibilityUseCase,
  ) {
    super();
  }

  async execute(
    input: ExpireGracePeriodsInput = {},
  ): Promise<ExpireGracePeriodsOutput> {
    const referenceDate = input.referenceDate ?? new Date();
    const subscriptions =
      await this.subscriptionRepository.findBaseInGraceWithExpiredGraceEnd(
        referenceDate,
      );

    let suspendedCount = 0;
    const suspendedEstablishmentIds: string[] = [];

    for (const subscription of subscriptions) {
      if (subscription.status !== 'GRACE') {
        continue;
      }

      const graceEndsAt = subscription.graceEndsAt;
      if (!graceEndsAt || !isGracePeriodExpired(graceEndsAt, referenceDate)) {
        continue;
      }

      subscription.suspend();
      await this.subscriptionRepository.save(subscription);
      suspendedCount += 1;
      suspendedEstablishmentIds.push(subscription.establishmentId);
    }

    let syncedEstablishmentCount = 0;

    if (suspendedEstablishmentIds.length > 0) {
      const syncResult =
        await this.syncEstablishmentBillingEligibilityUseCase.execute({
          establishmentIds: suspendedEstablishmentIds,
          source: 'RECONCILIATION',
        });
      syncedEstablishmentCount = syncResult.updatedCount;
    }

    this.logger.log(
      JSON.stringify({
        job: 'expire-grace-periods',
        referenceDate: referenceDate.toISOString().slice(0, 10),
        candidates: subscriptions.length,
        suspendedCount,
        syncedEstablishmentCount,
      }),
    );

    return { suspendedCount, syncedEstablishmentCount };
  }
}
