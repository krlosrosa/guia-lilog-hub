import { Test } from '@nestjs/testing';

import { FranchiseesFacadeImpl } from '~/modules/franchisees/application/facades/franchisees.facade';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

describe('FranchiseesFacadeImpl', () => {
  let facade: FranchiseesFacadeImpl;
  let findActiveByCity: ReturnType<typeof vi.fn>;
  let listActiveWithoutWallet: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findActiveByCity = vi.fn();
    listActiveWithoutWallet = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        FranchiseesFacadeImpl,
        {
          provide: FranchiseeRepository,
          useValue: { findActiveByCity, listActiveWithoutWallet },
        },
      ],
    }).compile();

    facade = moduleRef.get(FranchiseesFacadeImpl);
  });

  it('delegates findActiveByCity to the repository', async () => {
    const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const dto = {
      franchiseeId: '11111111-1111-4111-8111-111111111111',
      franchiseeName: 'Franquia Teste',
      commissionRate: 12.5,
      walletId: null,
    };

    findActiveByCity.mockResolvedValue(dto);

    const result = await facade.findActiveByCity(cityId);

    expect(findActiveByCity).toHaveBeenCalledWith(cityId);
    expect(result).toEqual(dto);
  });

  it('delegates listActiveWithoutWallet to the repository', async () => {
    const pendencies = [
      {
        franchiseeId: '11111111-1111-4111-8111-111111111111',
        name: 'João Silva',
        email: 'joao@example.com',
        phone: '11987654321',
        commissionRate: 12.5,
        cityCount: 1,
      },
    ];

    listActiveWithoutWallet.mockResolvedValue(pendencies);

    const result = await facade.listActiveWithoutWallet();

    expect(listActiveWithoutWallet).toHaveBeenCalled();
    expect(result).toEqual(pendencies);
  });
});
