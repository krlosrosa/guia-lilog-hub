export abstract class SplitSyncJobEnqueuer {
  abstract enqueueForCities(cityIds: string[]): Promise<void>;
}

export const SPLIT_SYNC_JOB_NAME = 'sync-subscription-splits';

export interface SplitSyncJobData {
  cityIds: string[];
}
