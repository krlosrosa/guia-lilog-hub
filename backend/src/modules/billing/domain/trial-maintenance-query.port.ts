export interface TrialMaintenanceCandidate {
  establishmentId: string;
  ownerId: string;
  cityId: string;
  createdAt: Date;
  cityHasPrice: boolean;
  isActive: boolean;
  isComplete: boolean;
}

export abstract class TrialMaintenanceQueryRepository {
  abstract findCandidatesWithoutActiveBase(): Promise<TrialMaintenanceCandidate[]>;
}
