import { Injectable } from '@nestjs/common';

import { TrialNotificationLedger } from '~/modules/billing/domain/trial-notification-ledger.port';

@Injectable()
export class InMemoryTrialNotificationLedger extends TrialNotificationLedger {
  private readonly recordedKeys = new Set<string>();

  async tryRecord(input: {
    establishmentId: string;
    notificationKey: string;
    referenceDate: Date;
  }): Promise<boolean> {
    const dedupeKey = `${input.establishmentId}:${input.notificationKey}`;

    if (this.recordedKeys.has(dedupeKey)) {
      return false;
    }

    this.recordedKeys.add(dedupeKey);
    return true;
  }

  clear(): void {
    this.recordedKeys.clear();
  }
}
