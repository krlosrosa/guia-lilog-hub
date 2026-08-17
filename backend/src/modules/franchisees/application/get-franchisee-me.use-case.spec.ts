import { Test } from '@nestjs/testing';

import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { GetFranchiseeMeUseCase } from '~/modules/franchisees/application/get-franchisee-me.use-case';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('GetFranchiseeMeUseCase', () => {
  const franchiseeId = '11111111-1111-4111-8111-111111111111';
  const userId = '22222222-2222-4222-8222-222222222222';

  let useCase: GetFranchiseeMeUseCase;
  let findByUserId: ReturnType<typeof vi.fn>;
  let listCitiesByFranchiseeId: ReturnType<typeof vi.fn>;
  let findUserById: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findByUserId = vi.fn();
    listCitiesByFranchiseeId = vi.fn();
    findUserById = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        GetFranchiseeMeUseCase,
        {
          provide: FranchiseeRepository,
          useValue: { findByUserId, listCitiesByFranchiseeId },
        },
        {
          provide: UserRepository,
          useValue: { findById: findUserById },
        },
      ],
    }).compile();

    useCase = moduleRef.get(GetFranchiseeMeUseCase);
  });

  it('returns profile with name, email, commissionRate and cities', async () => {
    const franchisee = new Franchisee({
      id: franchiseeId,
      userId,
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 12.5,
    });
    const user = new User({
      id: userId,
      email: 'joao@example.com',
      passwordHash: 'hash',
      role: 'FRANCHISEE',
    });
    const cities = [
      {
        cityId: '33333333-3333-4333-8333-333333333333',
        name: 'Curitiba',
        stateCode: 'PR',
        slug: 'curitiba-pr',
        isActive: true,
      },
    ];

    findByUserId.mockResolvedValue(franchisee);
    findUserById.mockResolvedValue(user);
    listCitiesByFranchiseeId.mockResolvedValue(cities);

    const result = await useCase.execute({ userId });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.profile).toEqual({
        name: 'João Silva',
        email: 'joao@example.com',
        commissionRate: 12.5,
        cities,
      });
    }
  });

  it('returns FRANCHISEE_NOT_FOUND when franchisee does not exist', async () => {
    findByUserId.mockResolvedValue(null);

    const result = await useCase.execute({ userId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
  });

  it('returns FRANCHISEE_NOT_FOUND when linked user does not exist', async () => {
    findByUserId.mockResolvedValue(
      new Franchisee({
        id: franchiseeId,
        userId,
        name: 'João Silva',
        phone: '11987654321',
        commissionRate: 12.5,
      }),
    );
    findUserById.mockResolvedValue(null);

    const result = await useCase.execute({ userId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
  });
});
