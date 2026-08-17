import { Injectable, Logger } from '@nestjs/common';

import {
  TrialEndingNotifier,
  type TrialEndingNotificationInput,
  type TrialExpiredNotificationInput,
} from '~/modules/billing/domain/trial-ending-notifier.port';

@Injectable()
export class LoggingTrialEndingNotifier extends TrialEndingNotifier {
  private readonly logger = new Logger(LoggingTrialEndingNotifier.name);

  async notifyTrialEnding(input: TrialEndingNotificationInput): Promise<void> {
    this.logger.log(
      JSON.stringify({
        event: 'trial_ending_notification',
        establishmentId: input.establishmentId,
        ownerId: input.ownerId,
        daysRemaining: input.daysRemaining,
      }),
    );
  }

  async notifyTrialExpired(input: TrialExpiredNotificationInput): Promise<void> {
    this.logger.log(
      JSON.stringify({
        event: 'trial_expired_notification',
        establishmentId: input.establishmentId,
        ownerId: input.ownerId,
      }),
    );
  }
}
