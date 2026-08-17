vi.mock('server-only', () => ({}));

const { mockAssertSuperAdmin, mockApiMutateJson, mockApiGet } = vi.hoisted(
  () => ({
    mockAssertSuperAdmin: vi.fn(),
    mockApiMutateJson: vi.fn(),
    mockApiGet: vi.fn(),
  }),
);

vi.mock('~/lib/assert-role', () => ({
  assertSuperAdmin: mockAssertSuperAdmin,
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

vi.mock('next/navigation', () => ({
  notFound: vi.fn(),
  unstable_rethrow: vi.fn(),
}));

describe('categories.actions', () => {
  let createCategory: typeof import('~/actions/taxonomy/categories.actions').createCategory;
  let toggleCategoryStatus: typeof import('~/actions/taxonomy/categories.actions').toggleCategoryStatus;

  beforeAll(async () => {
    const mod = await import('~/actions/taxonomy/categories.actions');
    createCategory = mod.createCategory;
    toggleCategoryStatus = mod.toggleCategoryStatus;
  });

  beforeEach(() => {
    mockAssertSuperAdmin.mockResolvedValue({
      sub: '1',
      email: 'a@b.com',
      role: 'SUPER_ADMIN',
    });
    mockApiMutateJson.mockReset();
  });

  it('requires super admin before mutating', async () => {
    mockAssertSuperAdmin.mockRejectedValue(new Error('Forbidden'));

    await expect(
      createCategory({ parentId: null, slug: 'x', name: 'X' }),
    ).rejects.toThrow('Forbidden');
    expect(mockApiMutateJson).not.toHaveBeenCalled();
  });

  it('does not expose session token in action results', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        category: {
          id: 'c1',
          parentId: null,
          slug: 'beleza',
          name: 'Beleza',
          legacyEnum: null,
          sortOrder: 1,
          isActive: true,
          createdAt: '',
          updatedAt: '',
        },
        staleCount: 3,
      },
    });

    const result = await createCategory({
      parentId: null,
      slug: 'beleza',
      name: 'Beleza',
    });

    expect(JSON.stringify(result)).not.toMatch(/Bearer|token|Authorization/i);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.staleCount).toBe(3);
    }
  });

  it('maps slug duplicate reason to Portuguese message', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'DISCOVERY_TAXONOMY_SLUG_DUPLICATE' },
    });

    const result = await createCategory({
      parentId: null,
      slug: 'beleza',
      name: 'Beleza',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('DISCOVERY_TAXONOMY_SLUG_DUPLICATE');
      expect(result.error.message).toContain('slug');
    }
  });

  it('maps hierarchy cycle reason to Portuguese message', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'DISCOVERY_TAXONOMY_CYCLE' },
    });

    const result = await createCategory({
      parentId: 'child-id',
      slug: 'x',
      name: 'X',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('DISCOVERY_TAXONOMY_CYCLE');
      expect(result.error.message).toContain('ciclo');
    }
  });

  it('toggleCategoryStatus returns updated category with staleCount', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        category: {
          id: 'c1',
          parentId: null,
          slug: 'beleza',
          name: 'Beleza',
          legacyEnum: null,
          sortOrder: 1,
          isActive: false,
          createdAt: '',
          updatedAt: '',
        },
        staleCount: 0,
      },
    });

    const result = await toggleCategoryStatus('c1', false);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.category.isActive).toBe(false);
    }
  });
});
