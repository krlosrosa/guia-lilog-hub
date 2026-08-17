vi.mock('server-only', () => ({}));

const { mockAssertFranchisee, mockApiMutateJson } = vi.hoisted(() => ({
  mockAssertFranchisee: vi.fn(),
  mockApiMutateJson: vi.fn(),
}));

vi.mock('~/lib/assert-role', () => ({
  assertFranchisee: mockAssertFranchisee,
}));

vi.mock('~/lib/api-client', () => ({
  apiClient: { get: vi.fn() },
  apiMutateJson: mockApiMutateJson,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn().mockResolvedValue(undefined),
}));

describe('taxonomy-city synonyms.actions', () => {
  let createCitySynonym: typeof import('~/actions/taxonomy-city/synonyms.actions').createCitySynonym;

  beforeAll(async () => {
    const mod = await import('~/actions/taxonomy-city/synonyms.actions');
    createCitySynonym = mod.createCitySynonym;
  });

  beforeEach(() => {
    mockAssertFranchisee.mockResolvedValue({
      sub: '1',
      email: 'f@b.com',
      role: 'FRANCHISEE',
    });
    mockApiMutateJson.mockReset();
  });

  it('maps synonym duplicate reason to readable message', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE' },
    });

    const result = await createCitySynonym({
      cityId: 'city-1',
      kind: 'CATEGORY',
      targetId: 'cat-1',
      term: 'barbeiro',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toContain('termo');
    }
  });
});
