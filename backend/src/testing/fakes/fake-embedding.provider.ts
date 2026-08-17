import { createHash } from 'node:crypto';

import { AiEmbeddingProviderPort, type EmbeddedVector } from '~/core/ai/ai-embedding.provider.abstract';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';
import type {
  CandidateQuery,
  CandidateRow,
  CityCategoryAvailabilityRow,
  IndexState,
  IndexStatus,
  SemanticProfileData,
  UpsertEmbeddingInput,
} from '~/modules/discovery/domain/semantic-profile.types';
import { isBillingVitrineEligibleAt } from '~/modules/establishments/domain/establishment-vitrine-eligibility';

export function textToEmbeddingVector(
  text: string,
  dimensions = 1536,
): number[] {
  const vector = new Array<number>(dimensions).fill(0);
  const tokens = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

  for (const token of tokens) {
    const digest = createHash('sha256').update(token).digest();

    for (let offset = 0; offset < 8; offset += 1) {
      const index = digest[offset]! % dimensions;
      vector[index] += 1;
    }
  }

  const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value ** 2, 0));

  return vector.map((value) => value / (magnitude || 1));
}

function cosineSimilarity(left: number[], right: number[]): number {
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;

  for (let index = 0; index < left.length; index += 1) {
    dot += left[index]! * right[index]!;
    leftNorm += left[index]! ** 2;
    rightNorm += right[index]! ** 2;
  }

  if (leftNorm === 0 || rightNorm === 0) {
    return 0;
  }

  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

type SeededEstablishment = CandidateRow & {
  cityId: string;
  isActive: boolean;
  status: IndexStatus;
  embedding: number[];
  categoryId?: string | null;
  categoryName?: string;
  categorySlug?: string;
};

export class InMemorySemanticIndexRepository extends SemanticIndexRepository {
  private readonly profiles = new Map<string, SemanticProfileData>();
  private readonly embeddings = new Map<
    string,
    UpsertEmbeddingInput & { status: IndexStatus; failureReason: string | null }
  >();
  private readonly seeded = new Map<string, SeededEstablishment>();

  seedEstablishment(input: SeededEstablishment): void {
    this.seeded.set(input.establishmentId, input);
    this.embeddings.set(input.establishmentId, {
      establishmentId: input.establishmentId,
      contentHash: 'seed',
      embedding: input.embedding,
      model: 'fake',
      dimensions: input.embedding.length,
      status: input.status,
      failureReason: null,
    });
  }

  async findIndexState(establishmentId: string): Promise<IndexState | null> {
    const profile = this.profiles.get(establishmentId);
    const embedding = this.embeddings.get(establishmentId);

    if (!profile && !embedding) {
      return null;
    }

    return {
      establishmentId,
      sourceHash: profile?.sourceHash ?? null,
      contentHash: embedding?.contentHash ?? null,
      status: embedding?.status ?? 'PENDING',
      failureReason: embedding?.failureReason ?? null,
    };
  }

  async upsertProfile(profile: SemanticProfileData): Promise<void> {
    this.profiles.set(profile.establishmentId, profile);
  }

  async upsertEmbedding(input: UpsertEmbeddingInput): Promise<void> {
    this.embeddings.set(input.establishmentId, {
      ...input,
      status: 'INDEXED',
      failureReason: null,
    });
  }

  async markFailed(establishmentId: string, reason: string): Promise<void> {
    const existing = this.embeddings.get(establishmentId);
    this.embeddings.set(establishmentId, {
      establishmentId,
      contentHash: existing?.contentHash ?? '0'.repeat(64),
      embedding: existing?.embedding ?? new Array(1536).fill(0),
      model: existing?.model ?? 'fake',
      dimensions: existing?.dimensions ?? 1536,
      status: 'FAILED',
      failureReason: reason,
    });
  }

  async markStale(establishmentId: string): Promise<void> {
    const existing = this.embeddings.get(establishmentId);
    this.embeddings.set(establishmentId, {
      establishmentId,
      contentHash: existing?.contentHash ?? '0'.repeat(64),
      embedding: existing?.embedding ?? new Array(1536).fill(0),
      model: existing?.model ?? 'fake',
      dimensions: existing?.dimensions ?? 1536,
      status: 'STALE',
      failureReason: null,
    });
  }

  async listPendingIds(limit: number): Promise<string[]> {
    return this.listReindexTargetIds(true, limit);
  }

  async listReindexTargetIds(
    onlyPending: boolean,
    limit: number,
  ): Promise<string[]> {
    const ids = [...this.embeddings.entries()]
      .filter(([, value]) =>
        onlyPending
          ? ['PENDING', 'STALE', 'FAILED'].includes(value.status)
          : true,
      )
      .map(([id]) => id);

    return ids.slice(0, limit);
  }

  async countByStatus(): Promise<Record<IndexStatus, number>> {
    const counts: Record<IndexStatus, number> = {
      PENDING: 0,
      INDEXED: 0,
      STALE: 0,
      FAILED: 0,
    };

    for (const embedding of this.embeddings.values()) {
      counts[embedding.status] += 1;
    }

    return counts;
  }

  async searchCandidates(query: CandidateQuery): Promise<CandidateRow[]> {
    const queryMagnitude = Math.sqrt(
      query.queryVector.reduce((sum, value) => sum + value ** 2, 0),
    );
    const normalizedQuery = query.queryVector.map(
      (value) => value / (queryMagnitude || 1),
    );

    const rows = [...this.seeded.values()]
      .filter((candidate) => candidate.cityId === query.cityId)
      .filter((candidate) => candidate.isActive)
      .filter((candidate) => candidate.isComplete)
      .filter((candidate) => candidate.status === 'INDEXED')
      .filter((candidate) => {
        if (!query.applyBillingVitrineGate) {
          return true;
        }

        return isBillingVitrineEligibleAt({
          billingEligible: candidate.billingEligible,
          billingEligibleUntil: candidate.billingEligibleUntil,
        });
      })
      .map((candidate) => {
        const similarity = cosineSimilarity(
          normalizedQuery,
          candidate.embedding,
        );

        return {
          establishmentId: candidate.establishmentId,
          name: candidate.name,
          slug: candidate.slug,
          neighborhood: candidate.neighborhood,
          similarity,
          lat: candidate.lat,
          lng: candidate.lng,
          averageRating: candidate.averageRating,
          businessHours: candidate.businessHours,
          isComplete: candidate.isComplete,
          billingEligible: candidate.billingEligible,
          billingEligibleUntil: candidate.billingEligibleUntil,
        } satisfies CandidateRow;
      })
      .sort((left, right) => right.similarity - left.similarity);

    return rows.slice(0, query.candidateLimit);
  }

  async listCategoryAvailability(input: {
    cityId: string;
    applyBillingVitrineGate: boolean;
  }): Promise<CityCategoryAvailabilityRow[]> {
    const counts = new Map<
      string,
      CityCategoryAvailabilityRow & { cityId: string }
    >();

    for (const candidate of this.seeded.values()) {
      if (candidate.cityId !== input.cityId) {
        continue;
      }

      if (!candidate.isActive || !candidate.isComplete) {
        continue;
      }

      if (candidate.status !== 'INDEXED') {
        continue;
      }

      if (
        input.applyBillingVitrineGate &&
        !isBillingVitrineEligibleAt({
          billingEligible: candidate.billingEligible,
          billingEligibleUntil: candidate.billingEligibleUntil,
        })
      ) {
        continue;
      }

      if (!candidate.categoryId) {
        continue;
      }

      const existing = counts.get(candidate.categoryId);
      if (existing) {
        existing.establishmentCount += 1;
        continue;
      }

      counts.set(candidate.categoryId, {
        categoryId: candidate.categoryId,
        name: candidate.categoryName ?? candidate.categoryId,
        slug: candidate.categorySlug ?? candidate.categoryId,
        establishmentCount: 1,
        cityId: candidate.cityId,
      });
    }

    return [...counts.values()]
      .filter((row) => row.establishmentCount > 0)
      .sort((left, right) => right.establishmentCount - left.establishmentCount)
      .map(({ cityId: _cityId, ...row }) => row);
  }
}

export class FakeEmbeddingProvider extends AiEmbeddingProviderPort {
  readonly model = 'fake-embedding';
  readonly dimensions = 1536;

  async embed(inputs: string[]): Promise<EmbeddedVector[]> {
    return inputs.map((input) => ({
      vector: textToEmbeddingVector(input, this.dimensions),
      tokens: input.split(/\s+/).length,
    }));
  }
}
