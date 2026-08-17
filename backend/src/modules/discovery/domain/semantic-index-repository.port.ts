import type {
  CandidateQuery,
  CandidateRow,
  CityCategoryAvailabilityRow,
  IndexState,
  IndexStatus,
  SemanticProfileData,
  UpsertEmbeddingInput,
} from '~/modules/discovery/domain/semantic-profile.types';

export abstract class SemanticIndexRepository {
  abstract findIndexState(establishmentId: string): Promise<IndexState | null>;

  abstract upsertProfile(profile: SemanticProfileData): Promise<void>;

  abstract upsertEmbedding(input: UpsertEmbeddingInput): Promise<void>;

  abstract markFailed(establishmentId: string, reason: string): Promise<void>;

  abstract markStale(establishmentId: string): Promise<void>;

  abstract listPendingIds(limit: number): Promise<string[]>;

  abstract listReindexTargetIds(
    onlyPending: boolean,
    limit: number,
  ): Promise<string[]>;

  abstract countByStatus(): Promise<Record<IndexStatus, number>>;

  abstract searchCandidates(query: CandidateQuery): Promise<CandidateRow[]>;

  abstract listCategoryAvailability(input: {
    cityId: string;
    applyBillingVitrineGate: boolean;
  }): Promise<CityCategoryAvailabilityRow[]>;
}
