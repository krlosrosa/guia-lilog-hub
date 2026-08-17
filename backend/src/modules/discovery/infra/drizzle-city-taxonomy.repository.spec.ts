import type { DrizzleService } from '~/core/database/drizzle.service';
import {
  CityTaxonomySlugDuplicateError,
  CityTaxonomySynonymDuplicateError,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { DrizzleCityTaxonomyRepository } from '~/modules/discovery/infra/drizzle-city-taxonomy.repository';

type QueryChain = {
  select: ReturnType<typeof vi.fn>;
  from: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  orderBy: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  offset: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  values: ReturnType<typeof vi.fn>;
  returning: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  leftJoin: ReturnType<typeof vi.fn>;
  innerJoin: ReturnType<typeof vi.fn>;
  groupBy: ReturnType<typeof vi.fn>;
  onConflictDoUpdate: ReturnType<typeof vi.fn>;
  onConflictDoNothing: ReturnType<typeof vi.fn>;
  transaction: ReturnType<typeof vi.fn>;
};

function createQueryChain(): QueryChain {
  const chain = {} as QueryChain;

  chain.select = vi.fn().mockReturnValue(chain);
  chain.from = vi.fn().mockReturnValue(chain);
  chain.where = vi.fn().mockReturnValue(chain);
  chain.orderBy = vi.fn().mockReturnValue(chain);
  chain.limit = vi.fn().mockResolvedValue([]);
  chain.offset = vi.fn().mockResolvedValue([]);
  chain.insert = vi.fn().mockReturnValue(chain);
  chain.values = vi.fn().mockReturnValue(chain);
  chain.returning = vi.fn().mockResolvedValue([]);
  chain.update = vi.fn().mockReturnValue(chain);
  chain.set = vi.fn().mockReturnValue(chain);
  chain.delete = vi.fn().mockReturnValue(chain);
  chain.leftJoin = vi.fn().mockReturnValue(chain);
  chain.innerJoin = vi.fn().mockReturnValue(chain);
  chain.groupBy = vi.fn().mockReturnValue(chain);
  chain.onConflictDoUpdate = vi.fn().mockResolvedValue(undefined);
  chain.onConflictDoNothing = vi.fn().mockResolvedValue(undefined);
  chain.transaction = vi.fn(async (callback: (tx: QueryChain) => Promise<void>) =>
    callback(chain),
  );

  return chain;
}

function createRepository() {
  const chain = createQueryChain();
  const drizzleService = {
    db: chain,
  } as unknown as DrizzleService;

  return {
    repository: new DrizzleCityTaxonomyRepository(drizzleService),
    chain,
  };
}

const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const scopedCategoryRow = {
  id: '11111111-1111-4111-8111-111111111111',
  parentId: null,
  cityId,
  slug: 'acai-de-tigela',
  name: 'Açaí de tigela',
  legacyEnum: null,
  sortOrder: 0,
  isActive: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  deletedAt: null,
  scope: 'LOCAL' as const,
  activeInCity: true,
};

const scopedAttributeRow = {
  id: '22222222-2222-4222-8222-222222222222',
  cityId,
  slug: 'wifi-local',
  name: 'Wi-Fi local',
  isActive: true,
  linkedCategoryCount: 1,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  deletedAt: null,
  scope: 'LOCAL' as const,
  activeInCity: true,
};

const scopedSynonymRow = {
  id: '33333333-3333-4333-8333-333333333333',
  kind: 'CATEGORY' as const,
  targetId: scopedCategoryRow.id,
  targetName: 'Açaí de tigela',
  term: 'acaí',
  cityId,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  deletedAt: null,
  scope: 'LOCAL' as const,
};

describe('DrizzleCityTaxonomyRepository', () => {
  it('lists effective categories with pagination metadata', async () => {
    const { repository, chain } = createRepository();
    let selectCall = 0;

    chain.select.mockImplementation(() => {
      selectCall += 1;
      if (selectCall === 1) {
        chain.where.mockResolvedValueOnce([{ count: 1 }]);
      } else {
        chain.where.mockReturnValueOnce(chain);
        chain.orderBy.mockReturnValueOnce(chain);
        chain.limit.mockReturnValueOnce(chain);
        chain.offset.mockResolvedValueOnce([scopedCategoryRow]);
      }
      return chain;
    });

    const result = await repository.listEffectiveCategories(cityId, {
      page: 1,
      limit: 20,
      search: 'acai',
      level: 'root',
    });

    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.scope).toBe('LOCAL');
    expect(result.data[0]?.activeInCity).toBe(true);
    expect(result.meta.total).toBe(1);
  });

  it('lists effective attributes with linked category count', async () => {
    const { repository, chain } = createRepository();

    chain.where.mockReturnValueOnce(chain).mockReturnValueOnce(chain);
    chain.limit.mockReturnValueOnce(chain);
    chain.offset.mockResolvedValueOnce([scopedAttributeRow]);
    chain.orderBy.mockReturnValueOnce(chain);
    chain.select.mockImplementationOnce(() => chain);
    chain.from.mockImplementationOnce(() => chain);
    chain.where.mockResolvedValueOnce([{ count: 1 }]);

    const result = await repository.listEffectiveAttributes(cityId, {
      page: 1,
      limit: 20,
    });

    expect(result.data[0]?.linkedCategoryCount).toBe(1);
    expect(result.data[0]?.scope).toBe('LOCAL');
  });

  it('lists city synonyms with scope and target name from join', async () => {
    const { repository, chain } = createRepository();

    chain.where.mockReturnValueOnce(chain).mockReturnValueOnce(chain);
    chain.leftJoin.mockReturnValue(chain);
    chain.orderBy.mockReturnValueOnce(chain);
    chain.limit.mockReturnValueOnce(chain);
    chain.offset.mockResolvedValueOnce([scopedSynonymRow]);
    chain.select.mockImplementationOnce(() => chain);
    chain.from.mockImplementationOnce(() => chain);
    chain.where.mockResolvedValueOnce([{ count: 1 }]);

    const result = await repository.listCitySynonyms(cityId, {
      page: 1,
      limit: 20,
    });

    expect(result.data[0]?.targetName).toBe('Açaí de tigela');
    expect(result.data[0]?.scope).toBe('LOCAL');
  });

  it('finds a scoped category by id', async () => {
    const { repository, chain } = createRepository();

    chain.limit.mockResolvedValueOnce([scopedCategoryRow]);

    const result = await repository.findScopedCategory(
      scopedCategoryRow.id,
      cityId,
    );

    expect(result?.slug).toBe('acai-de-tigela');
    expect(result?.activeInCity).toBe(true);
  });

  it('creates a local category with city_id from scope param', async () => {
    const { repository, chain } = createRepository();

    chain.limit.mockResolvedValueOnce([]);
    chain.returning.mockResolvedValueOnce([
      {
        ...scopedCategoryRow,
        deletedAt: null,
      },
    ]);

    const result = await repository.createLocalCategory(cityId, {
      parentId: null,
      slug: 'Açaí de tigela',
      name: 'Açaí de tigela',
    });

    expect(chain.insert).toHaveBeenCalled();
    expect(result.cityId).toBe(cityId);
    expect(result.scope).toBe('LOCAL');
  });

  it('rejects duplicate local category slug in the same city', async () => {
    const { repository, chain } = createRepository();

    chain.limit.mockResolvedValueOnce([
      {
        ...scopedCategoryRow,
        deletedAt: null,
      },
    ]);

    await expect(
      repository.createLocalCategory(cityId, {
        parentId: null,
        slug: 'acai-de-tigela',
        name: 'Duplicado',
      }),
    ).rejects.toBeInstanceOf(CityTaxonomySlugDuplicateError);
  });

  it('upserts activation on city_taxonomy_activations PK', async () => {
    const { repository, chain } = createRepository();

    await repository.setActivation(
      cityId,
      'CATEGORY',
      scopedCategoryRow.id,
      false,
    );

    expect(chain.insert).toHaveBeenCalled();
    expect(chain.onConflictDoUpdate).toHaveBeenCalled();
  });

  it('counts city dependencies filtered by establishment city_id', async () => {
    const { repository, chain } = createRepository();
    let selectCall = 0;

    chain.select.mockImplementation(() => {
      selectCall += 1;
      if (selectCall === 1) {
        chain.from.mockReturnValueOnce(chain);
        chain.where.mockResolvedValueOnce([{ count: 0 }]);
      } else {
        chain.from.mockReturnValueOnce(chain);
        chain.where.mockResolvedValueOnce([{ count: 2 }]);
      }
      return chain;
    });

    const result = await repository.countCityDependencies(
      'CATEGORY',
      scopedCategoryRow.id,
      cityId,
    );

    expect(result.establishments).toBe(2);
    expect(result.children).toBe(0);
  });

  it('reconciles attribute categories inside a transaction', async () => {
    const { repository, chain } = createRepository();

    await repository.setLocalAttributeCategories(
      scopedAttributeRow.id,
      cityId,
      ['44444444-4444-4444-8444-444444444444'],
    );

    expect(chain.transaction).toHaveBeenCalled();
    expect(chain.delete).toHaveBeenCalled();
    expect(chain.insert).toHaveBeenCalled();
  });

  it('rejects duplicate local synonym term in the same city', async () => {
    const { repository, chain } = createRepository();

    chain.limit.mockResolvedValueOnce([
      {
        ...scopedSynonymRow,
        deletedAt: null,
      },
    ]);

    await expect(
      repository.createLocalSynonym(cityId, {
        kind: 'CATEGORY',
        targetId: scopedCategoryRow.id,
        term: 'acaí',
      }),
    ).rejects.toBeInstanceOf(CityTaxonomySynonymDuplicateError);
  });

  it('soft deletes a local synonym scoped to city', async () => {
    const { repository, chain } = createRepository();

    chain.returning.mockResolvedValueOnce([{ id: scopedSynonymRow.id }]);

    const deleted = await repository.deleteLocalSynonym(
      scopedSynonymRow.id,
      cityId,
    );

    expect(deleted).toBe(true);
    expect(chain.update).toHaveBeenCalled();
  });

  it('lists the effective category tree without pagination', async () => {
    const { repository, chain } = createRepository();

    chain.orderBy.mockResolvedValueOnce([
      {
        id: scopedCategoryRow.id,
        name: scopedCategoryRow.name,
        slug: scopedCategoryRow.slug,
        parentId: null,
        scope: 'LOCAL' as const,
      },
    ]);

    const result = await repository.listEffectiveCategoryTree(cityId);

    expect(result).toEqual([
      {
        id: scopedCategoryRow.id,
        name: scopedCategoryRow.name,
        slug: scopedCategoryRow.slug,
        parentId: null,
        scope: 'LOCAL',
      },
    ]);
    expect(chain.orderBy).toHaveBeenCalled();
  });

  it('returns empty attributes when categoryIds is empty', async () => {
    const { repository, chain } = createRepository();

    const result = await repository.listEffectiveAttributesForCategories(
      cityId,
      [],
    );

    expect(result).toEqual([]);
    expect(chain.select).not.toHaveBeenCalled();
  });

  it('lists effective attributes linked to the requested categories', async () => {
    const { repository, chain } = createRepository();
    const categoryId = '44444444-4444-4444-8444-444444444444';

    chain.orderBy.mockResolvedValueOnce([
      {
        id: scopedAttributeRow.id,
        name: scopedAttributeRow.name,
        slug: scopedAttributeRow.slug,
        scope: 'LOCAL' as const,
        categoryIds: [categoryId],
      },
    ]);

    const result = await repository.listEffectiveAttributesForCategories(
      cityId,
      [categoryId],
    );

    expect(result).toEqual([
      {
        id: scopedAttributeRow.id,
        name: scopedAttributeRow.name,
        slug: scopedAttributeRow.slug,
        scope: 'LOCAL',
        categoryIds: [categoryId],
      },
    ]);
    expect(chain.innerJoin).toHaveBeenCalled();
  });
});
