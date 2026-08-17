import { FranchiseeCityScopeAdapter } from '~/modules/discovery/infra/franchisee-city-scope.adapter';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('FranchiseeCityScopeAdapter', () => {
  const franchiseeUserId = 'franchisee-user-1';
  const franchiseeId = 'franchisee-1';
  const cityA = 'city-a';
  const cityB = 'city-b';
  const cityC = 'city-c';

  let findByUserId: ReturnType<typeof vi.fn>;
  let listCitiesByFranchiseeId: ReturnType<typeof vi.fn>;
  let adapter: FranchiseeCityScopeAdapter;

  beforeEach(() => {
    findByUserId = vi.fn();
    listCitiesByFranchiseeId = vi.fn();

    const franchiseeRepository = {
      findByUserId,
      listCitiesByFranchiseeId,
    } as unknown as FranchiseeRepository;

    adapter = new FranchiseeCityScopeAdapter(franchiseeRepository);
  });

  it('returns ALL for SUPER_ADMIN', async () => {
    await expect(
      adapter.listAuthorizedCityIds({
        userId: 'admin-1',
        role: 'SUPER_ADMIN',
      }),
    ).resolves.toBe('ALL');

    await expect(
      adapter.canAccessCity(
        { userId: 'admin-1', role: 'SUPER_ADMIN' },
        cityA,
      ),
    ).resolves.toBe(true);

    expect(findByUserId).not.toHaveBeenCalled();
    expect(listCitiesByFranchiseeId).not.toHaveBeenCalled();
  });

  it('returns linked cities for FRANCHISEE', async () => {
    findByUserId.mockResolvedValue(
      new Franchisee({
        id: franchiseeId,
        userId: franchiseeUserId,
        name: 'Franqueado',
        phone: '11999999999',
        commissionRate: 10,
        isActive: true,
      }),
    );
    listCitiesByFranchiseeId.mockResolvedValue([
      {
        cityId: cityA,
        name: 'City A',
        stateCode: 'SP',
        slug: 'city-a',
        isActive: true,
      },
      {
        cityId: cityB,
        name: 'City B',
        stateCode: 'RJ',
        slug: 'city-b',
        isActive: true,
      },
    ]);

    await expect(
      adapter.listAuthorizedCityIds({
        userId: franchiseeUserId,
        role: 'FRANCHISEE',
      }),
    ).resolves.toEqual([cityA, cityB]);

    expect(findByUserId).toHaveBeenCalledWith(franchiseeUserId);
    expect(listCitiesByFranchiseeId).toHaveBeenCalledWith(franchiseeId);
  });

  it('returns true when franchisee can access a linked city', async () => {
    findByUserId.mockResolvedValue(
      new Franchisee({
        id: franchiseeId,
        userId: franchiseeUserId,
        name: 'Franqueado',
        phone: '11999999999',
        commissionRate: 10,
        isActive: true,
      }),
    );
    listCitiesByFranchiseeId.mockResolvedValue([
      {
        cityId: cityA,
        name: 'City A',
        stateCode: 'SP',
        slug: 'city-a',
        isActive: true,
      },
    ]);

    await expect(
      adapter.canAccessCity(
        { userId: franchiseeUserId, role: 'FRANCHISEE' },
        cityA,
      ),
    ).resolves.toBe(true);
  });

  it('returns false when franchisee accesses a city outside the link', async () => {
    findByUserId.mockResolvedValue(
      new Franchisee({
        id: franchiseeId,
        userId: franchiseeUserId,
        name: 'Franqueado',
        phone: '11999999999',
        commissionRate: 10,
        isActive: true,
      }),
    );
    listCitiesByFranchiseeId.mockResolvedValue([
      {
        cityId: cityA,
        name: 'City A',
        stateCode: 'SP',
        slug: 'city-a',
        isActive: true,
      },
    ]);

    await expect(
      adapter.canAccessCity(
        { userId: franchiseeUserId, role: 'FRANCHISEE' },
        cityC,
      ),
    ).resolves.toBe(false);
  });

  it('returns an empty list when franchisee profile is missing', async () => {
    findByUserId.mockResolvedValue(null);

    await expect(
      adapter.listAuthorizedCityIds({
        userId: 'missing-user',
        role: 'FRANCHISEE',
      }),
    ).resolves.toEqual([]);

    await expect(
      adapter.canAccessCity(
        { userId: 'missing-user', role: 'FRANCHISEE' },
        cityA,
      ),
    ).resolves.toBe(false);

    expect(listCitiesByFranchiseeId).not.toHaveBeenCalled();
  });

  it('returns an empty list for unknown roles', async () => {
    const actor = {
      userId: 'owner-1',
      role: 'ESTABLISHMENT_OWNER',
    } as Parameters<FranchiseeCityScopeAdapter['listAuthorizedCityIds']>[0];

    await expect(adapter.listAuthorizedCityIds(actor)).resolves.toEqual([]);
    await expect(adapter.canAccessCity(actor, cityA)).resolves.toBe(false);

    expect(findByUserId).not.toHaveBeenCalled();
    expect(listCitiesByFranchiseeId).not.toHaveBeenCalled();
  });
});
