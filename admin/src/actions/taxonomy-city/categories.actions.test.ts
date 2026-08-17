vi.mock('server-only', () => ({}));

const { mockAssertFranchisee, mockApiMutateJson, mockApiGet } = vi.hoisted(
  () => ({
    mockAssertFranchisee: vi.fn(),
    mockApiMutateJson: vi.fn(),
    mockApiGet: vi.fn(),
  }),
);

vi.mock('~/lib/assert-role', () => ({
  assertFranchisee: mockAssertFranchisee,
}));

vi.mock('~/lib/api-client', () => ({
  apiClient: {
    get: mockApiGet,
  },
  apiMutateJson: mockApiMutateJson,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn().mockResolvedValue(undefined),
}));

describe('taxonomy-city categories.actions', () => {
  let createCityCategory: typeof import('~/actions/taxonomy-city/categories.actions').createCityCategory;

  beforeAll(async () => {
    const mod = await import('~/actions/taxonomy-city/categories.actions');
    createCityCategory = mod.createCityCategory;
  });

  beforeEach(() => {
    mockAssertFranchisee.mockResolvedValue({
      sub: '1',
      email: 'f@b.com',
      role: 'FRANCHISEE',
    });
    mockApiMutateJson.mockReset();
  });

  it('requires franchisee before mutating', async () => {
    mockAssertFranchisee.mockRejectedValue(new Error('Forbidden'));

    await expect(
      createCityCategory({
        cityId: 'city-1',
        parentId: null,
        slug: 'x',
        name: 'X',
      }),
    ).rejects.toThrow('Forbidden');
    expect(mockApiMutateJson).not.toHaveBeenCalled();
  });

  it('maps global readonly reason to readable message', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'DISCOVERY_TAXONOMY_GLOBAL_READONLY' },
    });

    const result = await createCityCategory({
      cityId: 'city-1',
      parentId: null,
      slug: 'x',
      name: 'X',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toContain('globais');
      expect(JSON.stringify(result)).not.toMatch(/Bearer|access_token/i);
    }
  });

  it('does not expose session token in action results', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 201,
      data: {
        category: {
          id: 'c1',
          parentId: null,
          slug: 'local',
          name: 'Local',
          legacyEnum: null,
          sortOrder: 0,
          isActive: true,
          scope: 'LOCAL',
          cityId: 'city-1',
          activeInCity: true,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        staleCount: 2,
      },
    });

    const result = await createCityCategory({
      cityId: 'city-1',
      parentId: null,
      slug: 'local',
      name: 'Local',
    });

    expect(result.ok).toBe(true);
    expect(JSON.stringify(result)).not.toMatch(/Bearer|access_token/i);
  });
});
