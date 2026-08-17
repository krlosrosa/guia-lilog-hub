import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { TRIAL_ENDING_NOTIFICATION_DAYS } from '~/modules/billing/application/gateways/billing-maintenance.constants';
import { BillingStatusService } from '~/modules/billing/domain/services/billing-status.service';
import { TrialEndingNotifier } from '~/modules/billing/domain/trial-ending-notifier.port';
import { TrialMaintenanceQueryRepository } from '~/modules/billing/domain/trial-maintenance-query.port';
import { TrialNotificationLedger } from '~/modules/billing/domain/trial-notification-ledger.port';

export interface NotifyTrialEndingInput {
  referenceDate?: Date;
}

export interface NotifyTrialEndingOutput {
  endingNotificationsSent: number;
  expiredNotificationsSent: number;
}

function formatLedgerDate(referenceDate: Date): string {
  return referenceDate.toISOString().slice(0, 10);
}

@Injectable()
export class NotifyTrialEndingUseCase extends AbstractUseCase<
  NotifyTrialEndingInput,
  NotifyTrialEndingOutput
> {
  private readonly logger = new Logger(NotifyTrialEndingUseCase.name);
  private readonly billingStatusService = new BillingStatusService();

  constructor(
    private readonly configService: ConfigService,
    private readonly trialMaintenanceQueryRepository: TrialMaintenanceQueryRepository,
    private readonly trialNotificationLedger: TrialNotificationLedger,
    private readonly trialEndingNotifier: TrialEndingNotifier,
  ) {
    super();
  }

  async execute(
    input: NotifyTrialEndingInput = {},
  ): Promise<NotifyTrialEndingOutput> {
    const referenceDate = input.referenceDate ?? new Date();
    const trialDays = this.configService.get<number>('BILLING_TRIAL_DAYS', 15);
    const candidates =
      await this.trialMaintenanceQueryRepository.findCandidatesWithoutActiveBase();

    let endingNotificationsSent = 0;
    let expiredNotificationsSent = 0;

    for (const candidate of candidates) {
      const derived = this.billingStatusService.derive({
        establishmentCreatedAt: candidate.createdAt,
        cityHasPrice: candidate.cityHasPrice,
        trialDays,
        referenceDate,
        isActive: candidate.isActive,
        isComplete: candidate.isComplete,
        baseSubscription: null,
      });

      if (derived.status === 'TRIAL') {
        const daysRemaining = derived.trialDaysRemaining ?? 0;

        if (
          !TRIAL_ENDING_NOTIFICATION_DAYS.includes(
            daysRemaining as (typeof TRIAL_ENDING_NOTIFICATION_DAYS)[number],
          )
        ) {
          continue;
        }

        const recorded = await this.trialNotificationLedger.tryRecord({
          establishmentId: candidate.establishmentId,
          notificationKey: `trial-ending:${daysRemaining}:${formatLedgerDate(referenceDate)}`,
          referenceDate,
        });

        if (!recorded) {
          continue;
        }

        await this.trialEndingNotifier.notifyTrialEnding({
          establishmentId: candidate.establishmentId,
          ownerId: candidate.ownerId,
          daysRemaining,
        });
        endingNotificationsSent += 1;
        continue;
      }

      if (derived.status !== 'SUSPENDED') {
        continue;
      }

      const recorded = await this.trialNotificationLedger.tryRecord({
        establishmentId: candidate.establishmentId,
        notificationKey: `trial-expired:${formatLedgerDate(referenceDate)}`,
        referenceDate,
      });

      if (!recorded) {
        continue;
      }

      await this.trialEndingNotifier.notifyTrialExpired({
        establishmentId: candidate.establishmentId,
        ownerId: candidate.ownerId,
      });
      expiredNotificationsSent += 1;
    }

    this.logger.log(
      JSON.stringify({
        job: 'notify-trial-ending',
        referenceDate: formatLedgerDate(referenceDate),
        candidates: candidates.length,
        endingNotificationsSent,
        expiredNotificationsSent,
      }),
    );

    return { endingNotificationsSent, expiredNotificationsSent };
  }
}
