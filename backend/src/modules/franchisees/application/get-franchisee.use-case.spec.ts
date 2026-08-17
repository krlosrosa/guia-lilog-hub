import { Test } from '@nestjs/testing';

import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { GetFranchiseeUseCase } from '~/modules/franchisees/application/get-franchisee.use-case';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('GetFranchiseeUseCase', () => {
  const franchiseeId = '11111111-1111-4111-8111-111111111111';
  const userId = '22222222-2222-4222-8222-222222222222';

  let useCase: GetFranchiseeUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let listCitiesByFranchiseeId: ReturnType<typeof vi.fn>;
  let findUserById: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findById = vi.fn();
    listCitiesByFranchiseeId = vi.fn();
    findUserById = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        GetFranchiseeUseCase,
        {
          provide: FranchiseeRepository,
          useValue: { findById, listCitiesByFranchiseeId },
        },
        {
          provide: UserRepository,
          useValue: { findById: findUserById },
        },
      ],
    }).compile();

    useCase = moduleRef.get(GetFranchiseeUseCase);
  });

  it('returns franchisee detail with email and cities', async () => {
    const franchisee = new Franchisee({
      id: franchiseeId,
      userId,
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 15,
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
        name: 'São Paulo',
        stateCode: 'SP',
        slug: 'sao-paulo-sp',
        isActive: true,
      },
    ];

    findById.mockResolvedValue(franchisee);
    findUserById.mockResolvedValue(user);
    listCitiesByFranchiseeId.mockResolvedValue(cities);

    const result = await useCase.execute({ id: franchiseeId });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.franchisee.name).toBe('João Silva');
      expect(result.franchisee.email).toBe('joao@example.com');
      expect(result.franchisee.cities).toEqual(cities);
    }
  });

  it('returns FRANCHISEE_NOT_FOUND when franchisee does not exist', async () => {
    findById.mockResolvedValue(null);

    const result = await useCase.execute({ id: franchiseeId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
  });

  it('returns FRANCHISEE_NOT_FOUND when linked user does not exist', async () => {
    findById.mockResolvedValue(
      new Franchisee({
        id: franchiseeId,
        userId,
        name: 'João Silva',
        phone: '11987654321',
        commissionRate: 15,
      }),
    );
    findUserById.mockResolvedValue(null);

    const result = await useCase.execute({ id: franchiseeId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
  });
});
