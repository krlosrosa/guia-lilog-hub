export type CollectionRunStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'SUCCEEDED'
  | 'FAILED';

export type CollectionRunRecord = {
  id: string;
  cinemaId: string;
  weekStart: string;
  sourceUrl: string;
  status: CollectionRunStatus;
  failureReason: string | null;
  filmsCount: number | null;
  sessionsCount: number | null;
  extractionLayer: string | null;
  templateVersion: number | null;
  forceAi: boolean;
  payload: unknown | null;
  startedAt: Date | null;
  finishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CollectionRunWorkerRecord = CollectionRunRecord & {
  cityId: string;
};

export type CollectionRunCounts = {
  filmsCount: number;
  sessionsCount: number;
};

export type CollectionRunTelemetry = {
  extractionLayer: string;
  templateVersion?: number | null;
};

export type CreateCollectionRunInput = {
  cinemaId: string;
  weekStart: string;
  sourceUrl: string;
  forceAi?: boolean;
};

export abstract class CollectionRunRepository {
  abstract create(input: CreateCollectionRunInput): Promise<CollectionRunRecord>;

  abstract findById(
    id: string,
    cityId: string,
  ): Promise<CollectionRunRecord | null>;

  abstract findByIdForWorker(id: string): Promise<CollectionRunWorkerRecord | null>;

  abstract findLatestByCinema(
    cinemaId: string,
    cityId: string,
  ): Promise<CollectionRunRecord | null>;

  abstract markRunning(
    id: string,
    cinemaId: string,
  ): Promise<CollectionRunRecord | null>;

  abstract markSucceeded(
    id: string,
    cinemaId: string,
    payload: unknown,
    counts: CollectionRunCounts,
    telemetry?: CollectionRunTelemetry,
  ): Promise<CollectionRunRecord | null>;

  abstract markFailed(
    id: string,
    cinemaId: string,
    reason: string,
  ): Promise<CollectionRunRecord | null>;
}
