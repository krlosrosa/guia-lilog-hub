import { Injectable } from '@nestjs/common';

import { EstablishmentBillingContextLoader } from '~/modules/billing/application/services/establishment-billing-context.loader';
import type { EstablishmentBillingStatusDto } from '~/modules/billing/domain/billing-status.types';
import { BillingStatusService } from '~/modules/billing/domain/services/billing-status.service';
import type { Subscription } from '~/modules/billing/domain/subscription.entity';
import type { EstablishmentBillingContextDto } from '~/modules/establishments/application/facades/establishments.facade';

export abstract class BillingFacade {
  abstract getBillingStatus(
    establishmentIds: string[],
  ): Promise<Map<string, EstablishmentBillingStatusDto>>;
}

@Injectable()
export class BillingFacadeImpl extends BillingFacade {
  private readonly billingStatusService = new BillingStatusService();

  constructor(
    private readonly billingContextLoader: EstablishmentBillingContextLoader,
  ) {
    super();
  }

  async getBillingStatus(
    establishmentIds: string[],
  ): Promise<Map<string, EstablishmentBillingStatusDto>> {
    const { snapshots, trialDays, referenceDate } =
      await this.billingContextLoader.load(establishmentIds);
    const result = new Map<string, EstablishmentBillingStatusDto>();

    for (const snapshot of snapshots.values()) {
      result.set(
        snapshot.establishmentId,
        this.buildStatusDto({
          context: snapshot.context,
          baseSubscription: snapshot.baseSubscription,
          cityHasPrice: snapshot.cityHasPrice,
          trialDays,
          referenceDate,
        }),
      );
    }

    return result;
  }

  private buildStatusDto(input: {
    context: EstablishmentBillingContextDto;
    baseSubscription: Subscription | null;
    cityHasPrice: boolean;
    trialDays: number;
    referenceDate: Date;
  }): EstablishmentBillingStatusDto {
    const derived = this.billingStatusService.derive({
      establishmentCreatedAt: input.context.createdAt,
      cityHasPrice: input.cityHasPrice,
      trialDays: input.trialDays,
      referenceDate: input.referenceDate,
      isActive: input.context.isActive,
      isComplete: input.context.isComplete,
      baseSubscription: input.baseSubscription
        ? {
            status: input.baseSubscription.status,
            paidUntil: input.baseSubscription.paidUntil,
          }
        : null,
    });

    return {
      establishmentId: input.context.establishmentId,
      status: derived.status,
      trialDaysRemaining: derived.trialDaysRemaining,
      paidUntil: derived.paidUntil,
      nextDueDate: input.baseSubscription?.toDto().nextDueDate ?? null,
      graceEndsAt: input.baseSubscription?.toDto().graceEndsAt ?? null,
      isVitrineEligible: derived.isVitrineEligible,
    };
  }
}
