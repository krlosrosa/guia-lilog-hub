export abstract class TrialNotificationLedger {
  abstract tryRecord(input: {
    establishmentId: string;
    notificationKey: string;
    referenceDate: Date;
  }): Promise<boolean>;
}
