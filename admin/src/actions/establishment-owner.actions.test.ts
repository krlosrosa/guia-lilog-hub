vi.mock('server-only', () => ({}));

const { mockAssertEstablishmentOwner, mockApiMutateJson, mockApiGet } =
  vi.hoisted(() => ({
    mockAssertEstablishmentOwner: vi.fn(),
    mockApiMutateJson: vi.fn(),
    mockApiGet: vi.fn(),
  }));

vi.mock('~/lib/assert-role', () => ({
  assertEstablishmentOwner: mockAssertEstablishmentOwner,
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

describe('establishment-owner.actions', () => {
  let getEstablishmentOwnerMe: typeof import('~/actions/establishment-owner.actions').getEstablishmentOwnerMe;
  let countOwnerEstablishments: typeof import('~/actions/establishment-owner.actions').countOwnerEstablishments;
  let patchEstablishmentOwnerMe: typeof import('~/actions/establishment-owner.actions').patchEstablishmentOwnerMe;
  let patchEstablishmentOwnerMeAction: typeof import('~/actions/establishment-owner.actions').patchEstablishmentOwnerMeAction;

  beforeAll(async () => {
    const mod = await import('~/actions/establishment-owner.actions');
    getEstablishmentOwnerMe = mod.getEstablishmentOwnerMe;
    countOwnerEstablishments = mod.countOwnerEstablishments;
    patchEstablishmentOwnerMe = mod.patchEstablishmentOwnerMe;
    patchEstablishmentOwnerMeAction = mod.patchEstablishmentOwnerMeAction;
  });

  beforeEach(() => {
    mockAssertEstablishmentOwner.mockResolvedValue({
      sub: 'owner-1',
      email: 'carlos@gmail.com',
      role: 'ESTABLISHMENT_OWNER',
    });
    mockApiGet.mockReset();
    mockApiMutateJson.mockReset();
  });

  it('getEstablishmentOwnerMe calls backend me endpoint', async () => {
    mockApiGet.mockResolvedValue({
      name: 'Carlos Mendes',
      email: 'carlos@gmail.com',
      phone: null,
      profileComplete: false,
    });

    const profile = await getEstablishmentOwnerMe();

    expect(mockApiGet).toHaveBeenCalledWith('/v1/establishment-owner/me');
    expect(profile.profileComplete).toBe(false);
  });

  it('countOwnerEstablishments returns meta total', async () => {
    mockApiGet.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 1, totalPages: 0 },
    });

    await expect(countOwnerEstablishments()).resolves.toBe(0);
    expect(mockApiGet).toHaveBeenCalledWith('/v1/establishments?limit=1');
  });

  it('patchEstablishmentOwnerMe returns updated profile', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        name: 'Carlos Mendes',
        email: 'carlos@gmail.com',
        phone: '14999998888',
        profileComplete: true,
      },
    });

    const result = await patchEstablishmentOwnerMe({ phone: '14999998888' });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.profileComplete).toBe(true);
    }
    expect(mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/establishment-owner/me',
      'PATCH',
      { phone: '14999998888' },
    );
  });

  it('patchEstablishmentOwnerMeAction validates phone before patch', async () => {
    const result = await patchEstablishmentOwnerMeAction(null, new FormData());

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toMatch(/telefone/i);
    }
    expect(mockApiMutateJson).not.toHaveBeenCalled();
  });

  it('patchEstablishmentOwnerMeAction normalizes phone and patches profile', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        name: 'Carlos Mendes',
        email: 'carlos@gmail.com',
        phone: '14999998888',
        profileComplete: true,
      },
    });

    const formData = new FormData();
    formData.set('phone', '(14) 99999-8888');

    const result = await patchEstablishmentOwnerMeAction(null, formData);

    expect(result.ok).toBe(true);
    expect(mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/establishment-owner/me',
      'PATCH',
      { phone: '14999998888' },
    );
  });
});
