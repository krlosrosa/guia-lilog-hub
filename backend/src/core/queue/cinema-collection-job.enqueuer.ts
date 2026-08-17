export const CINEMA_COLLECTION_JOB_NAME = 'cinema-collection';

export type CinemaCollectionJobData = {
  runId: string;
};

export abstract class CinemaCollectionJobEnqueuer {
  abstract enqueue(data: CinemaCollectionJobData): Promise<void>;
}
