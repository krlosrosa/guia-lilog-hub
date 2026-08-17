import { Test } from '@nestjs/testing';

import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';
import {
  CreateFranchiseeUseCase,
  type CreateFranchiseeInput,
} from '~/modules/franchisees/application/create-franchisee.use-case';
import {
  FRANCHISEE_CITY_INACTIVE_REASON,
  FRANCHISEE_CITY_OCCUPIED_REASON,
  FRANCHISEE_EMAIL_DUPLICATE_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('CreateFranchiseeUseCase', () => {
  const userId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const cityId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  const input: CreateFranchiseeInput = {
    name: 'João Silva',
    email: 'joao@example.com',
    phone: '11987654321',
    commissionRate: 12.5,
    cityIds: [cityId],
  };

  let useCase: CreateFranchiseeUseCase;
  let existsEmail: ReturnType<typeof vi.fn>;
  let hasActiveFranchiseeOnCity: ReturnType<typeof vi.fn>;
  let saveFranchisee: ReturnType<typeof vi.fn>;
  let linkCity: ReturnType<typeof vi.fn>;
  let findCityById: ReturnType<typeof vi.fn>;
  let saveUser: ReturnType<typeof vi.fn>;
  let hash: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    existsEmail = vi.fn();
    hasActiveFranchiseeOnCity = vi.fn();
    saveFranchisee = vi.fn(async (franchisee: Franchisee) => franchisee);
    linkCity = vi.fn();
    findCityById = vi.fn();
    saveUser = vi.fn(async (user: User) =>
      new User({
        id: userId,
        email: user.email.toString(),
        passwordHash: user.passwordHash,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
      }),
    );
    hash = vi.fn(async () => 'hashed-password');

    const moduleRef = await Test.createTestingModule({
      providers: [
        CreateFranchiseeUseCase,
        {
          provide: FranchiseeRepository,
          useValue: {
            existsEmail,
            hasActiveFranchiseeOnCity,
            save: saveFranchisee,
            linkCity,
          },
        },
        {
          provide: UserRepository,
          useValue: { save: saveUser },
        },
        {
          provide: CityRepository,
          useValue: { findById: findCityById },
        },
        {
          provide: PasswordHasher,
          useValue: { hash },
        },
      ],
    }).compile();

    useCase = moduleRef.get(CreateFranchiseeUseCase);
  });

  it('creates user, franchisee and city links with temporary password', async () => {
    existsEmail.mockResolvedValue(false);
    findCityById.mockResolvedValue(
      new City({
        id: cityId,
        name: 'São Paulo',
        stateCode: 'SP',
        slug: 'sao-paulo-sp',
      }),
    );
    hasActiveFranchiseeOnCity.mockResolvedValue(false);

    const result = await useCase.execute(input);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.franchisee.name).toBe('João Silva');
      expect(result.franchisee.userId).toBe(userId);
      expect(result.franchisee.isActive).toBe(true);
      expect(result.temporaryPassword).toBeTruthy();
      expect(result.temporaryPassword.length).toBeGreaterThanOrEqual(16);
    }

    expect(existsEmail).toHaveBeenCalledWith('joao@example.com');
    expect(hash).toHaveBeenCalledWith(result.success ? result.temporaryPassword : '');
    expect(saveUser).toHaveBeenCalledTimes(1);
    expect(saveFranchisee).toHaveBeenCalledTimes(1);
    expect(linkCity).toHaveBeenCalledTimes(1);
    expect(linkCity).toHaveBeenCalledWith(
      expect.any(String),
      cityId,
    );
  });

  it('returns FRANCHISEE_EMAIL_DUPLICATE when email already exists', async () => {
    existsEmail.mockResolvedValue(true);

    const result = await useCase.execute(input);

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_EMAIL_DUPLICATE_REASON,
    });
    expect(saveUser).not.toHaveBeenCalled();
    expect(saveFranchisee).not.toHaveBeenCalled();
  });

  it('returns FRANCHISEE_CITY_INACTIVE when city is inactive', async () => {
    existsEmail.mockResolvedValue(false);
    const inactiveCity = City.createNew({
      name: 'Recife',
      stateCode: 'PE',
      slug: 'recife-pe',
    });
    inactiveCity.setActive(false);
    findCityById.mockResolvedValue(inactiveCity);

    const result = await useCase.execute(input);

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_CITY_INACTIVE_REASON,
    });
    expect(saveUser).not.toHaveBeenCalled();
  });

  it('returns FRANCHISEE_CITY_INACTIVE when city does not exist', async () => {
    existsEmail.mockResolvedValue(false);
    findCityById.mockResolvedValue(null);

    const result = await useCase.execute(input);

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_CITY_INACTIVE_REASON,
    });
    expect(saveUser).not.toHaveBeenCalled();
  });

  it('returns FRANCHISEE_CITY_OCCUPIED when city has another active franchisee', async () => {
    existsEmail.mockResolvedValue(false);
    findCityById.mockResolvedValue(
      new City({
        id: cityId,
        name: 'São Paulo',
        stateCode: 'SP',
        slug: 'sao-paulo-sp',
      }),
    );
    hasActiveFranchiseeOnCity.mockResolvedValue(true);

    const result = await useCase.execute(input);

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_CITY_OCCUPIED_REASON,
    });
    expect(saveUser).not.toHaveBeenCalled();
  });
});
