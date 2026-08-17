import type { DrizzleService } from '~/core/database/drizzle.service';
import { DrizzleTaxonomyAdminRepository } from '~/modules/discovery/infra/drizzle-taxonomy-admin.repository';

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
  onConflictDoNothing: ReturnType<typeof vi.fn>;
  transaction: ReturnType<typeof vi.fn>;
  execute: ReturnType<typeof vi.fn>;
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
  chain.onConflictDoNothing = vi.fn().mockResolvedValue(undefined);
  chain.transaction = vi.fn(async (callback: (tx: QueryChain) => Promise<void>) =>
    callback(chain),
  );
  chain.execute = vi.fn().mockResolvedValue({ rows: [] });

  return chain;
}

function createRepository() {
  const chain = createQueryChain();
  const drizzleService = {
    db: chain,
  } as unknown as DrizzleService;

  return {
    repository: new DrizzleTaxonomyAdminRepository(drizzleService),
    chain,
  };
}

const categoryRow = {
  id: '11111111-1111-4111-8111-111111111111',
  parentId: null,
  slug: 'beleza',
  name: 'Beleza',
  legacyEnum: 'BEAUTY',
  sortOrder: 1,
  isActive: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  deletedAt: null,
};

const attributeRow = {
  id: '22222222-2222-4222-8222-222222222222',
  slug: 'wifi',
  name: 'Wi-Fi',
  isActive: true,
  linkedCategoryCount: 2,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  deletedAt: null,
};

const synonymRow = {
  id: '33333333-3333-4333-8333-333333333333',
  kind: 'CATEGORY' as const,
  targetId: categoryRow.id,
  targetName: 'Beleza',
  term: 'barbeiro',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  deletedAt: null,
};

describe('DrizzleTaxonomyAdminRepository', () => {
  it('lists categories with pagination metadata', async () => {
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
        chain.offset.mockResolvedValueOnce([categoryRow]);
      }
      return chain;
    });

    const result = await repository.listCategories({
      page: 1,
      limit: 20,
      search: 'bel',
      isActive: true,
      level: 'root',
    });

    expect(result.data).toHaveLength(1);
    expect(result.meta.total).toBe(1);
  });

  it('finds a category by id', async () => {
    const { repository, chain } = createRepository();

    chain.limit.mockResolvedValueOnce([categoryRow]);

    const result = await repository.findCategoryById(categoryRow.id);

    expect(result?.slug).toBe('beleza');
  });

  it('lists attributes with linked category count', async () => {
    const { repository, chain } = createRepository();

    chain.where.mockReturnValueOnce(chain).mockReturnValueOnce(chain);
    chain.limit.mockReturnValueOnce(chain);
    chain.offset.mockResolvedValueOnce([attributeRow]);
    chain.orderBy.mockReturnValueOnce(chain);
    chain.select.mockImplementationOnce(() => chain);
    chain.from.mockImplementationOnce(() => chain);
    chain.where.mockResolvedValueOnce([{ count: 1 }]);

    const result = await repository.listAttributes({
      page: 1,
      limit: 20,
    });

    expect(result.data[0]?.linkedCategoryCount).toBe(2);
  });

  it('reconciles attribute categories inside a transaction', async () => {
    const { repository, chain } = createRepository();

    await repository.setAttributeCategories(attributeRow.id, [
      '44444444-4444-4444-8444-444444444444',
    ]);

    expect(chain.transaction).toHaveBeenCalled();
    expect(chain.delete).toHaveBeenCalled();
    expect(chain.insert).toHaveBeenCalled();
  });

  it('lists synonyms with target name from join', async () => {
    const { repository, chain } = createRepository();

    chain.where.mockReturnValueOnce(chain).mockReturnValueOnce(chain);
    chain.leftJoin.mockReturnValue(chain);
    chain.orderBy.mockReturnValueOnce(chain);
    chain.limit.mockReturnValueOnce(chain);
    chain.offset.mockResolvedValueOnce([synonymRow]);
    chain.select.mockImplementationOnce(() => chain);
    chain.from.mockImplementationOnce(() => chain);
    chain.where.mockResolvedValueOnce([{ count: 1 }]);

    const result = await repository.listSynonyms({
      page: 1,
      limit: 20,
    });

    expect(result.data[0]?.targetName).toBe('Beleza');
  });

  it('soft deletes a synonym', async () => {
    const { repository, chain } = createRepository();

    chain.returning.mockResolvedValueOnce([{ id: synonymRow.id }]);

    const deleted = await repository.deleteSynonym(synonymRow.id);

    expect(deleted).toBe(true);
    expect(chain.update).toHaveBeenCalled();
  });

  it('lists descendant category ids from recursive query', async () => {
    const { repository, chain } = createRepository();

    chain.execute.mockResolvedValueOnce({
      rows: [{ id: 'child-id' }, { id: 'grandchild-id' }],
    });

    const result = await repository.listDescendantCategoryIds(categoryRow.id);

    expect(result).toEqual(['child-id', 'grandchild-id']);
  });
});
