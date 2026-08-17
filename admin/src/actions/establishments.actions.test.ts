vi.mock('server-only', () => ({}));

const {
  mockAssertEstablishmentOwner,
  mockApiMutateJson,
  mockApiGet,
  mockGetEstablishmentTaxonomyOptions,
} = vi.hoisted(() => ({
  mockAssertEstablishmentOwner: vi.fn(),
  mockApiMutateJson: vi.fn(),
  mockApiGet: vi.fn(),
  mockGetEstablishmentTaxonomyOptions: vi.fn(),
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

vi.mock('~/actions/establishment-taxonomy.actions', () => ({
  getEstablishmentTaxonomyOptions: mockGetEstablishmentTaxonomyOptions,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn().mockResolvedValue(undefined),
}));

describe('establishments.actions', () => {
  let listEstablishments: typeof import('~/actions/establishments.actions').listEstablishments;
  let createEstablishment: typeof import('~/actions/establishments.actions').createEstablishment;
  let createEstablishmentAction: typeof import('~/actions/establishments.actions').createEstablishmentAction;
  let getEstablishment: typeof import('~/actions/establishments.actions').getEstablishment;
  let patchEstablishmentIdentity: typeof import('~/actions/establishments.actions').patchEstablishmentIdentity;
  let patchEstablishmentIdentityAction: typeof import('~/actions/establishments.actions').patchEstablishmentIdentityAction;
  let patchEstablishmentProfile: typeof import('~/actions/establishments.actions').patchEstablishmentProfile;
  let patchEstablishmentProfileAction: typeof import('~/actions/establishments.actions').patchEstablishmentProfileAction;

  beforeAll(async () => {
    const mod = await import('~/actions/establishments.actions');
    listEstablishments = mod.listEstablishments;
    createEstablishment = mod.createEstablishment;
    createEstablishmentAction = mod.createEstablishmentAction;
    getEstablishment = mod.getEstablishment;
    patchEstablishmentIdentity = mod.patchEstablishmentIdentity;
    patchEstablishmentIdentityAction = mod.patchEstablishmentIdentityAction;
    patchEstablishmentProfile = mod.patchEstablishmentProfile;
    patchEstablishmentProfileAction = mod.patchEstablishmentProfileAction;
  });

  beforeEach(() => {
    mockAssertEstablishmentOwner.mockResolvedValue({
      sub: 'owner-1',
      email: 'carlos@gmail.com',
      role: 'ESTABLISHMENT_OWNER',
    });
    mockApiGet.mockReset();
    mockApiMutateJson.mockReset();
    mockGetEstablishmentTaxonomyOptions.mockResolvedValue({
      categories: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Alimentação',
          slug: 'alimentacao',
          parentId: null,
          scope: 'GLOBAL',
        },
      ],
      attributes: [],
    });
  });

  it('listEstablishments calls backend with pagination query', async () => {
    mockApiGet.mockResolvedValue({
      data: [
        {
          id: 'est-1',
          name: 'Padaria Nova',
          category: null,
          addressSummary: null,
          isComplete: false,
          isActive: true,
          resumeGroupHint: 'profile',
        },
      ],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    const result = await listEstablishments({ page: 1, limit: 20 });

    expect(mockApiGet).toHaveBeenCalledWith('/v1/establishments?page=1&limit=20');
    expect(result.data[0]?.isComplete).toBe(false);
  });

  it('createEstablishment posts name and returns establishment', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 201,
      data: {
        establishment: {
          id: 'est-2',
          name: 'Padaria do Carlos',
          slug: 'padaria-do-carlos',
          isComplete: false,
          isActive: true,
        },
      },
    });

    const result = await createEstablishment({ name: 'Padaria do Carlos' });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.id).toBe('est-2');
    }
    expect(mockApiMutateJson).toHaveBeenCalledWith('/v1/establishments', 'POST', {
      name: 'Padaria do Carlos',
    });
  });

  it('createEstablishment maps PROFILE_PHONE_REQUIRED reason', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'PROFILE_PHONE_REQUIRED' },
    });

    const result = await createEstablishment({ name: 'Barbearia Mendes' });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('PROFILE_PHONE_REQUIRED');
      expect(result.error.message).toMatch(/telefone/i);
    }
  });

  it('createEstablishmentAction validates name before create', async () => {
    const formData = new FormData();
    formData.set('name', '   ');

    const result = await createEstablishmentAction(null, formData);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toMatch(/nome/i);
    }
    expect(mockApiMutateJson).not.toHaveBeenCalled();
  });

  it('createEstablishmentAction creates establishment with trimmed name', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 201,
      data: {
        establishment: {
          id: 'est-3',
          name: 'Café Central',
          slug: 'cafe-central',
          isComplete: false,
          isActive: true,
        },
      },
    });

    const formData = new FormData();
    formData.set('name', '  Café Central  ');

    const result = await createEstablishmentAction(null, formData);

    expect(result.ok).toBe(true);
    expect(mockApiMutateJson).toHaveBeenCalledWith('/v1/establishments', 'POST', {
      name: 'Café Central',
    });
  });

  it('getEstablishment calls backend detail endpoint', async () => {
    mockApiGet.mockResolvedValue({
      establishment: {
        id: 'est-4',
        name: 'Padaria Nova',
        slug: 'padaria-nova',
        description: null,
        category: null,
        cep: null,
        street: null,
        number: null,
        complement: null,
        neighborhood: null,
        phone: null,
        coverPhotoKey: null,
        logoKey: null,
        businessHours: null,
        whatsapp: null,
        email: null,
        instagramOrSite: null,
        photos: [],
        isComplete: false,
        isActive: true,
      },
    });

    const result = await getEstablishment('est-4');

    expect(mockApiGet).toHaveBeenCalledWith('/v1/establishments/est-4');
    expect(result?.id).toBe('est-4');
  });

  it('patchEstablishmentIdentity patches identity section', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        establishment: {
          id: 'est-4',
          name: 'Padaria Nova',
          slug: 'padaria-centro',
          description: 'Pão quentinho',
          category: null,
          cep: null,
          street: null,
          number: null,
          complement: null,
          neighborhood: null,
          phone: null,
          isComplete: false,
          isActive: true,
        },
      },
    });

    const result = await patchEstablishmentIdentity({
      establishmentId: 'est-4',
      name: 'Padaria Nova',
      slug: 'padaria-centro',
      description: 'Pão quentinho',
    });

    expect(result.ok).toBe(true);
    expect(mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/establishments/est-4/identity',
      'PATCH',
      {
        name: 'Padaria Nova',
        slug: 'padaria-centro',
        description: 'Pão quentinho',
      },
    );
  });

  it('patchEstablishmentIdentity maps slug duplicate reason', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'ESTABLISHMENT_SLUG_DUPLICATE' },
    });

    const result = await patchEstablishmentIdentity({
      establishmentId: 'est-4',
      name: 'Padaria Nova',
      slug: 'slug-ocupado',
      description: null,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('ESTABLISHMENT_SLUG_DUPLICATE');
      expect(result.error.message).toMatch(/endereço na web/i);
    }
  });

  it('patchEstablishmentIdentityAction validates form before patch', async () => {
    const formData = new FormData();
    formData.set('name', '   ');
    formData.set('slug', 'slug inválido');
    formData.set('description', '');

    const result = await patchEstablishmentIdentityAction('est-4', null, formData);

    expect(result.ok).toBe(false);
    expect(mockApiMutateJson).not.toHaveBeenCalled();
  });

  it('patchEstablishmentProfile patches profile section', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        establishment: {
          id: 'est-4',
          name: 'Padaria Nova',
          slug: 'padaria-nova',
          description: null,
          category: null,
          categoryId: '11111111-1111-4111-8111-111111111111',
          subcategoryId: null,
          categoryName: 'Alimentação',
          subcategoryName: null,
          categorySource: 'OWNER',
          cep: '17010-000',
          street: 'Rua A',
          number: '10',
          complement: null,
          neighborhood: 'Centro',
          phone: null,
          isComplete: false,
          isActive: true,
        },
      },
    });

    const result = await patchEstablishmentProfile({
      establishmentId: 'est-4',
      categoryId: '11111111-1111-4111-8111-111111111111',
      subcategoryId: null,
      attributeIds: [],
      cep: '17010-000',
      street: 'Rua A',
      number: '10',
      complement: null,
      neighborhood: 'Centro',
    });

    expect(result.ok).toBe(true);
    expect(mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/establishments/est-4/profile',
      'PATCH',
      {
        categoryId: '11111111-1111-4111-8111-111111111111',
        subcategoryId: null,
        attributeIds: [],
        address: {
          cep: '17010-000',
          street: 'Rua A',
          number: '10',
          complement: null,
          neighborhood: 'Centro',
        },
      },
    );
  });

  it('patchEstablishmentProfile maps taxonomy reason codes', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 400,
      payload: { reason: 'ESTABLISHMENT_SUBCATEGORY_REQUIRED' },
    });

    const result = await patchEstablishmentProfile({
      establishmentId: 'est-4',
      categoryId: '11111111-1111-4111-8111-111111111111',
      subcategoryId: null,
      attributeIds: [],
      cep: '17010-000',
      street: 'Rua A',
      number: '10',
      complement: null,
      neighborhood: 'Centro',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('ESTABLISHMENT_SUBCATEGORY_REQUIRED');
      expect(result.error.message).toMatch(/subcategoria/i);
    }
  });

  it('patchEstablishmentProfileAction validates required profile fields', async () => {
    const formData = new FormData();
    formData.set('categoryId', '');
    formData.set('subcategoryId', '');
    formData.set('cep', '');
    formData.set('street', '');
    formData.set('number', '');
    formData.set('complement', '');
    formData.set('neighborhood', '');

    const result = await patchEstablishmentProfileAction('est-4', null, formData);

    expect(result.ok).toBe(false);
    expect(mockApiMutateJson).not.toHaveBeenCalled();
  });

  it('patchEstablishmentProfile sends lat and lng in address payload', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        establishment: {
          id: 'est-4',
          name: 'Padaria Nova',
          slug: 'padaria-nova',
          description: null,
          category: 'RESTAURANT',
          cep: '17010-000',
          street: 'Rua A',
          number: '10',
          complement: null,
          neighborhood: 'Centro',
          lat: -22.315486,
          lng: -49.063271,
          addressCity: 'Bauru',
          addressState: 'SP',
          phone: null,
          isComplete: false,
          isActive: true,
        },
      },
    });

    const formData = new FormData();
    formData.set('categoryId', '11111111-1111-4111-8111-111111111111');
    formData.set('subcategoryId', '');
    formData.set('cep', '17010000');
    formData.set('street', 'Rua A');
    formData.set('number', '10');
    formData.set('complement', '');
    formData.set('neighborhood', 'Centro');
    formData.set('lat', '-22.315486');
    formData.set('lng', '-49.063271');
    formData.set('locationCleared', 'false');
    formData.set('addressCity', 'Bauru');
    formData.set('addressState', 'SP');

    const result = await patchEstablishmentProfileAction('est-4', null, formData);

    expect(result.ok).toBe(true);
    expect(mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/establishments/est-4/profile',
      'PATCH',
      {
        categoryId: '11111111-1111-4111-8111-111111111111',
        subcategoryId: null,
        attributeIds: [],
        address: {
          cep: '17010000',
          street: 'Rua A',
          number: '10',
          complement: null,
          neighborhood: 'Centro',
          city: 'Bauru',
          state: 'SP',
          lat: -22.315486,
          lng: -49.063271,
        },
      },
    );
  });

  it('patchEstablishmentProfileAction sends locationCleared without coordinates', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        establishment: {
          id: 'est-4',
          name: 'Padaria Nova',
          slug: 'padaria-nova',
          description: null,
          category: 'RESTAURANT',
          cep: '17010-000',
          street: 'Rua A',
          number: '10',
          complement: null,
          neighborhood: 'Centro',
          lat: null,
          lng: null,
          addressCity: 'Bauru',
          addressState: 'SP',
          phone: null,
          isComplete: false,
          isActive: true,
        },
      },
    });

    const formData = new FormData();
    formData.set('categoryId', '11111111-1111-4111-8111-111111111111');
    formData.set('subcategoryId', '');
    formData.set('cep', '17010000');
    formData.set('street', 'Rua A');
    formData.set('number', '10');
    formData.set('complement', '');
    formData.set('neighborhood', 'Centro');
    formData.set('lat', '');
    formData.set('lng', '');
    formData.set('locationCleared', 'true');
    formData.set('addressCity', 'Bauru');
    formData.set('addressState', 'SP');

    const result = await patchEstablishmentProfileAction('est-4', null, formData);

    expect(result.ok).toBe(true);
    expect(mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/establishments/est-4/profile',
      'PATCH',
      {
        categoryId: '11111111-1111-4111-8111-111111111111',
        subcategoryId: null,
        attributeIds: [],
        address: {
          cep: '17010000',
          street: 'Rua A',
          number: '10',
          complement: null,
          neighborhood: 'Centro',
          city: 'Bauru',
          state: 'SP',
          locationCleared: true,
        },
      },
    );
  });

  it('patchEstablishmentProfileAction omits coordinates when hidden inputs are empty', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        establishment: {
          id: 'est-4',
          name: 'Padaria Nova',
          slug: 'padaria-nova',
          description: null,
          category: 'RESTAURANT',
          cep: '17010-000',
          street: 'Rua A',
          number: '10',
          complement: null,
          neighborhood: 'Centro',
          lat: null,
          lng: null,
          phone: null,
          isComplete: false,
          isActive: true,
        },
      },
    });

    const formData = new FormData();
    formData.set('categoryId', '11111111-1111-4111-8111-111111111111');
    formData.set('subcategoryId', '');
    formData.set('cep', '17010000');
    formData.set('street', 'Rua A');
    formData.set('number', '10');
    formData.set('complement', '');
    formData.set('neighborhood', 'Centro');
    formData.set('lat', '');
    formData.set('lng', '');
    formData.set('locationCleared', 'false');
    formData.set('addressCity', 'Bauru');
    formData.set('addressState', 'SP');

    await patchEstablishmentProfileAction('est-4', null, formData);

    expect(mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/establishments/est-4/profile',
      'PATCH',
      {
        categoryId: '11111111-1111-4111-8111-111111111111',
        subcategoryId: null,
        attributeIds: [],
        address: {
          cep: '17010000',
          street: 'Rua A',
          number: '10',
          complement: null,
          neighborhood: 'Centro',
          city: 'Bauru',
          state: 'SP',
        },
      },
    );
  });

  it('presignEstablishmentMedia posts presign payload', async () => {
    const { presignEstablishmentMedia } = await import('~/actions/establishments.actions');
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        uploadUrl: 'http://localhost:3002/api/v1/media/upload?token=abc',
        storageKey: 'establishments/est-4/cover/key.jpg',
        expiresAt: new Date().toISOString(),
      },
    });

    const result = await presignEstablishmentMedia({
      establishmentId: 'est-4',
      kind: 'cover',
      contentType: 'image/jpeg',
    });

    expect(result.ok).toBe(true);
    expect(mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/establishments/est-4/media/presign',
      'POST',
      { kind: 'cover', contentType: 'image/jpeg' },
    );
  });

  it('patchEstablishmentContact patches contact section', async () => {
    const { patchEstablishmentContact } = await import('~/actions/establishments.actions');
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        establishment: {
          id: 'est-4',
          name: 'Padaria Nova',
          slug: 'padaria-nova',
          description: null,
          category: 'RESTAURANT',
          cep: '17010-000',
          street: 'Rua A',
          number: '10',
          complement: null,
          neighborhood: 'Centro',
          phone: '14999998888',
          whatsapp: null,
          email: null,
          instagramOrSite: null,
          coverPhotoKey: null,
          logoKey: null,
          businessHours: null,
          isComplete: true,
          isActive: true,
        },
      },
    });

    const result = await patchEstablishmentContact({
      establishmentId: 'est-4',
      phone: '14999998888',
      whatsapp: null,
      email: null,
      instagramOrSite: null,
    });

    expect(result.ok).toBe(true);
    expect(mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/establishments/est-4/contact',
      'PATCH',
      {
        phone: '14999998888',
        whatsapp: null,
        email: null,
        instagramOrSite: null,
      },
    );
  });
});
