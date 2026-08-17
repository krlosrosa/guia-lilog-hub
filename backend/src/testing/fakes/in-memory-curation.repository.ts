import { buildPaginatedResult } from '~/common/pagination/pagination';
import {
  CurationRepository,
  type CurationDetail,
  type CurationListRow,
  type HumanCorrectionInput,
  type ListCurationQuery,
  type Paginated,
} from '~/modules/discovery/domain/curation-repository.port';
import type { IndexStatus } from '~/modules/discovery/domain/semantic-profile.types';

type EstablishmentRecord = {
  id: string;
  name: string;
  slug: string;
  cityId: string;
  cityName: string;
  categoryId: string | null;
  categorySource?: 'OWNER' | 'CURATION' | null;
  deletedAt: Date | null;
};

type ProfileRecord = {
  establishmentId: string;
  sourceHash: string;
  services: string[];
  specialties: string[];
  keywords: string[];
  suggestedCategoryId: string | null;
  confidence: 'LOW' | 'MEDIUM' | 'HIGH';
  source: 'AI' | 'OWNER';
  model: string | null;
  generatedAt: Date;
};

type EmbeddingRecord = {
  establishmentId: string;
  status: IndexStatus;
};

type EstablishmentAttributeRecord = {
  establishmentId: string;
  attributeId: string;
  attributeName: string;
  attributeSlug: string;
  source: 'AI' | 'OWNER';
};

export class InMemoryCurationRepository extends CurationRepository {
  private readonly establishments = new Map<string, EstablishmentRecord>();
  private readonly profiles = new Map<string, ProfileRecord>();
  private readonly embeddings = new Map<string, EmbeddingRecord>();
  private readonly attributes = new Map<string, EstablishmentAttributeRecord[]>();
  private readonly categoryNames = new Map<string, string>();
  private readonly attributeCatalog = new Map<
    string,
    { name: string; slug: string }
  >();

  seedEstablishment(input: EstablishmentRecord) {
    this.establishments.set(input.id, input);
  }

  seedProfile(input: ProfileRecord) {
    this.profiles.set(input.establishmentId, input);
  }

  seedEmbedding(establishmentId: string, status: IndexStatus) {
    this.embeddings.set(establishmentId, { establishmentId, status });
  }

  seedAttribute(input: EstablishmentAttributeRecord) {
    const current = this.attributes.get(input.establishmentId) ?? [];
    current.push(input);
    this.attributes.set(input.establishmentId, current);
    this.attributeCatalog.set(input.attributeId, {
      name: input.attributeName,
      slug: input.attributeSlug,
    });
  }

  registerCategoryName(categoryId: string, name: string) {
    this.categoryNames.set(categoryId, name);
  }

  registerAttribute(
    attributeId: string,
    input: { name: string; slug: string },
  ) {
    this.attributeCatalog.set(attributeId, input);
  }

  getEmbeddingStatus(establishmentId: string): IndexStatus | null {
    return this.embeddings.get(establishmentId)?.status ?? null;
  }

  getProfile(establishmentId: string): ProfileRecord | undefined {
    return this.profiles.get(establishmentId);
  }

  countEstablishmentsByCategoryIds(
    categoryIds: string[],
    cityId?: string,
  ): number {
    return [...this.establishments.values()].filter(
      (row) =>
        !row.deletedAt &&
        row.categoryId &&
        categoryIds.includes(row.categoryId) &&
        (cityId === undefined || row.cityId === cityId),
    ).length;
  }

  countEstablishmentsByAttributeId(attributeId: string): number {
    return [...this.attributes.entries()].filter(([, attrs]) =>
      attrs.some((item) => item.attributeId === attributeId),
    ).length;
  }

  async listForCuration(
    query: ListCurationQuery,
  ): Promise<Paginated<CurationListRow>> {
    const rows = [...this.establishments.values()]
      .filter((row) => {
        if (row.deletedAt) {
          return false;
        }
        if (query.search) {
          const term = query.search.toLowerCase();
          if (
            !row.name.toLowerCase().includes(term) &&
            !row.slug.toLowerCase().includes(term)
          ) {
            return false;
          }
        }
        if (query.cityId && row.cityId !== query.cityId) {
          return false;
        }

        const profile = this.profiles.get(row.id);
        const embedding = this.embeddings.get(row.id);

        if (query.priority === 'low-confidence') {
          return profile?.confidence === 'LOW';
        }
        if (query.priority === 'unclassified') {
          return row.categoryId === null;
        }
        if (query.priority === 'stale') {
          return (
            !embedding ||
            embedding.status === 'STALE' ||
            embedding.status === 'PENDING' ||
            embedding.status === 'FAILED'
          );
        }
        if (query.priority === 'curated') {
          return profile?.source === 'OWNER';
        }

        return true;
      })
      .map((row) => this.toListRow(row));

    rows.sort((left, right) => left.name.localeCompare(right.name));
    const start = (query.page - 1) * query.limit;
    const data = rows.slice(start, start + query.limit);

    return buildPaginatedResult(data, rows.length, query.page, query.limit);
  }

  async findCurationDetail(
    establishmentId: string,
  ): Promise<CurationDetail | null> {
    const establishment = this.establishments.get(establishmentId);
    if (!establishment || establishment.deletedAt) {
      return null;
    }

    const profile = this.profiles.get(establishmentId);
    const embedding = this.embeddings.get(establishmentId);
    const attrs = this.attributes.get(establishmentId) ?? [];

    return {
      establishmentId: establishment.id,
      name: establishment.name,
      slug: establishment.slug,
      cityId: establishment.cityId,
      cityName: establishment.cityName,
      categoryId: establishment.categoryId,
      categoryName: establishment.categoryId
        ? (this.categoryNames.get(establishment.categoryId) ?? null)
        : null,
      categorySource: establishment.categorySource ?? null,
      profile: profile
        ? {
            services: profile.services,
            specialties: profile.specialties,
            keywords: profile.keywords,
            suggestedCategoryId: profile.suggestedCategoryId,
            suggestedCategoryName: profile.suggestedCategoryId
              ? (this.categoryNames.get(profile.suggestedCategoryId) ?? null)
              : null,
            confidence: profile.confidence,
            source: profile.source,
            model: profile.model,
            generatedAt: profile.generatedAt,
          }
        : null,
      attributes: attrs.map((item) => ({
        attributeId: item.attributeId,
        attributeName: item.attributeName,
        attributeSlug: item.attributeSlug,
        source: item.source,
      })),
      indexStatus: embedding?.status ?? null,
    };
  }

  async saveHumanCorrection(input: HumanCorrectionInput): Promise<void> {
    const establishment = this.establishments.get(input.establishmentId);
    if (!establishment) {
      return;
    }

    const ownerCategoryLocked = establishment.categorySource === 'OWNER';

    if (!ownerCategoryLocked) {
      establishment.categoryId = input.categoryId;
      establishment.categorySource = input.categoryId ? 'CURATION' : null;
    }

    const existingProfile = this.profiles.get(input.establishmentId);
    this.profiles.set(input.establishmentId, {
      establishmentId: input.establishmentId,
      sourceHash: existingProfile?.sourceHash ?? '0'.repeat(64),
      services: input.services,
      specialties: input.specialties,
      keywords: existingProfile?.keywords ?? [],
      suggestedCategoryId: existingProfile?.suggestedCategoryId ?? null,
      confidence: 'HIGH',
      source: 'OWNER',
      model: existingProfile?.model ?? null,
      generatedAt: new Date(),
    });

    const preservedOwner = (this.attributes.get(input.establishmentId) ?? []).filter(
      (item) => item.source === 'OWNER' && input.attributeIds.includes(item.attributeId),
    );
    const nextAttributes = input.attributeIds.map((attributeId) => {
      const catalog = this.attributeCatalog.get(attributeId);
      return {
        establishmentId: input.establishmentId,
        attributeId,
        attributeName: catalog?.name ?? attributeId,
        attributeSlug: catalog?.slug ?? attributeId,
        source: 'OWNER' as const,
      };
    });

    this.attributes.set(input.establishmentId, [
      ...preservedOwner.filter(
        (item) => !nextAttributes.some((next) => next.attributeId === item.attributeId),
      ),
      ...nextAttributes,
    ]);
  }

  async markStaleByCategoryIds(
    categoryIds: string[],
    cityId?: string,
  ): Promise<number> {
    const ids = [...this.establishments.values()]
      .filter(
        (row) =>
          !row.deletedAt &&
          row.categoryId &&
          categoryIds.includes(row.categoryId) &&
          (cityId === undefined || row.cityId === cityId),
      )
      .map((row) => row.id);

    return this.markStaleByEstablishmentIds(ids);
  }

  async markStaleByAttributeId(
    attributeId: string,
    cityId?: string,
  ): Promise<number> {
    const ids = [...this.attributes.entries()]
      .filter(([establishmentId, attrs]) => {
        if (!attrs.some((item) => item.attributeId === attributeId)) {
          return false;
        }

        if (cityId === undefined) {
          return true;
        }

        const establishment = this.establishments.get(establishmentId);
        return establishment?.cityId === cityId;
      })
      .map(([establishmentId]) => establishmentId);

    return this.markStaleByEstablishmentIds(ids);
  }

  async markStaleByEstablishmentIds(ids: string[]): Promise<number> {
    let affected = 0;

    for (const id of ids) {
      const establishment = this.establishments.get(id);
      if (!establishment || establishment.deletedAt) {
        continue;
      }

      this.embeddings.set(id, { establishmentId: id, status: 'STALE' });
      affected += 1;
    }

    return affected;
  }

  private toListRow(row: EstablishmentRecord): CurationListRow {
    const profile = this.profiles.get(row.id);
    const embedding = this.embeddings.get(row.id);

    return {
      establishmentId: row.id,
      name: row.name,
      slug: row.slug,
      cityId: row.cityId,
      cityName: row.cityName,
      categoryId: row.categoryId,
      confidence: profile?.confidence ?? null,
      profileSource: profile?.source ?? null,
      indexStatus: embedding?.status ?? null,
    };
  }
}
