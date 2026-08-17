export interface TrialEndingNotificationInput {
  establishmentId: string;
  ownerId: string;
  daysRemaining: number;
}

export interface TrialExpiredNotificationInput {
  establishmentId: string;
  ownerId: string;
}

export abstract class TrialEndingNotifier {
  abstract notifyTrialEnding(
    input: TrialEndingNotificationInput,
  ): Promise<void>;

  abstract notifyTrialExpired(
    input: TrialExpiredNotificationInput,
  ): Promise<void>;
}
