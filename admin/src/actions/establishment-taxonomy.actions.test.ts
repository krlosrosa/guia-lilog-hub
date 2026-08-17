vi.mock('server-only', () => ({}));

const { mockAssertEstablishmentOwner, mockApiGet } = vi.hoisted(() => ({
  mockAssertEstablishmentOwner: vi.fn(),
  mockApiGet: vi.fn(),
}));

vi.mock('~/lib/assert-role', () => ({
  assertEstablishmentOwner: mockAssertEstablishmentOwner,
}));

vi.mock('~/lib/api-client', () => ({
  apiClient: {
    get: mockApiGet,
  },
}));

describe('establishment-taxonomy.actions', () => {
  let getEstablishmentTaxonomyOptions: typeof import('~/actions/establishment-taxonomy.actions').getEstablishmentTaxonomyOptions;

  beforeAll(async () => {
    const mod = await import('~/actions/establishment-taxonomy.actions');
    getEstablishmentTaxonomyOptions = mod.getEstablishmentTaxonomyOptions;
  });

  beforeEach(() => {
    mockAssertEstablishmentOwner.mockResolvedValue({
      sub: 'owner-1',
      email: 'owner@example.com',
      role: 'ESTABLISHMENT_OWNER',
    });
    mockApiGet.mockReset();
  });

  it('fetches taxonomy options scoped by establishment id', async () => {
    mockApiGet.mockResolvedValue({
      categories: [
        {
          id: 'cat-root',
          name: 'Alimentação',
          slug: 'alimentacao',
          parentId: null,
          scope: 'GLOBAL',
        },
        {
          id: 'cat-sub',
          name: 'Padaria',
          slug: 'padaria',
          parentId: 'cat-root',
          scope: 'LOCAL',
        },
      ],
      attributes: [
        {
          id: 'attr-1',
          name: 'Delivery',
          slug: 'delivery',
          scope: 'GLOBAL',
          categoryIds: ['cat-sub'],
        },
      ],
    });

    const result = await getEstablishmentTaxonomyOptions('est-1');

    expect(mockApiGet).toHaveBeenCalledWith('/v1/establishments/est-1/taxonomy');
    expect(result.categories).toHaveLength(2);
    expect(result.attributes[0]?.categoryIds).toEqual(['cat-sub']);
  });
});
