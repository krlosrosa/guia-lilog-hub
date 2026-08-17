import { LoginUseCase } from '~/modules/auth/application/login.use-case';
import type { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { INVALID_CREDENTIALS_REASON } from '~/modules/auth/domain/auth-reason-codes';
import type { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import type { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('LoginUseCase', () => {
  const user = new User({
    email: 'admin@example.com',
    passwordHash: 'hash',
    role: 'SUPER_ADMIN',
  });

  const franchiseeUser = new User({
    id: '22222222-2222-4222-8222-222222222222',
    email: 'franqueado@example.com',
    passwordHash: 'hash',
    role: 'FRANCHISEE',
  });

  const inactiveFranchisee = new Franchisee({
    id: '33333333-3333-4333-8333-333333333333',
    userId: franchiseeUser.id,
    name: 'João Silva',
    phone: '11987654321',
    commissionRate: 10,
    isActive: false,
  });

  const activeFranchisee = new Franchisee({
    id: inactiveFranchisee.id,
    userId: franchiseeUser.id,
    name: 'João Silva',
    phone: '11987654321',
    commissionRate: 10,
    isActive: true,
  });

  function createUseCase(deps: {
    userRepository: UserRepository;
    passwordHasher: PasswordHasher;
    franchiseeRepository?: FranchiseeRepository;
  }) {
    const franchiseeRepository = (deps.franchiseeRepository ?? {
      findByUserId: vi.fn(),
    }) as FranchiseeRepository;

    return new LoginUseCase(
      deps.userRepository,
      deps.passwordHasher,
      franchiseeRepository,
    );
  }

  it('returns INVALID_CREDENTIALS when email is unknown', async () => {
    const userRepository = {
      findByEmail: vi.fn().mockResolvedValue(null),
    } as unknown as UserRepository;
    const passwordHasher = {
      compare: vi.fn(),
    } as unknown as PasswordHasher;

    const useCase = createUseCase({ userRepository, passwordHasher });
    const result = await useCase.execute({
      email: 'missing@example.com',
      password: 'secret',
    });

    expect(result).toEqual({
      success: false,
      reason: INVALID_CREDENTIALS_REASON,
    });
  });

  it('returns INVALID_CREDENTIALS when password is wrong', async () => {
    const userRepository = {
      findByEmail: vi.fn().mockResolvedValue(user),
    } as unknown as UserRepository;
    const passwordHasher = {
      compare: vi.fn().mockResolvedValue(false),
    } as unknown as PasswordHasher;

    const useCase = createUseCase({ userRepository, passwordHasher });
    const result = await useCase.execute({
      email: 'admin@example.com',
      password: 'wrong',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.reason).toBe(INVALID_CREDENTIALS_REASON);
    }
  });

  it('returns INVALID_CREDENTIALS when user has no password hash', async () => {
    const googleUser = User.createGoogleOwner({
      email: 'owner@example.com',
      externalId: 'google-sub',
    });
    const userRepository = {
      findByEmail: vi.fn().mockResolvedValue(googleUser),
    } as unknown as UserRepository;
    const passwordHasher = {
      compare: vi.fn(),
    } as unknown as PasswordHasher;

    const useCase = createUseCase({ userRepository, passwordHasher });
    const result = await useCase.execute({
      email: 'owner@example.com',
      password: 'secret',
    });

    expect(result).toEqual({
      success: false,
      reason: INVALID_CREDENTIALS_REASON,
    });
    expect(passwordHasher.compare).not.toHaveBeenCalled();
  });

  it('returns user on valid credentials', async () => {
    const userRepository = {
      findByEmail: vi.fn().mockResolvedValue(user),
    } as unknown as UserRepository;
    const passwordHasher = {
      compare: vi.fn().mockResolvedValue(true),
    } as unknown as PasswordHasher;

    const useCase = createUseCase({ userRepository, passwordHasher });
    const result = await useCase.execute({
      email: 'admin@example.com',
      password: 'secret',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.user.email).toBe('admin@example.com');
    }
  });

  it('returns INVALID_CREDENTIALS when FRANCHISEE is inactive', async () => {
    const userRepository = {
      findByEmail: vi.fn().mockResolvedValue(franchiseeUser),
    } as unknown as UserRepository;
    const passwordHasher = {
      compare: vi.fn().mockResolvedValue(true),
    } as unknown as PasswordHasher;
    const franchiseeRepository = {
      findByUserId: vi.fn().mockResolvedValue(inactiveFranchisee),
    } as unknown as FranchiseeRepository;

    const useCase = createUseCase({
      userRepository,
      passwordHasher,
      franchiseeRepository,
    });
    const result = await useCase.execute({
      email: 'franqueado@example.com',
      password: 'secret',
    });

    expect(result).toEqual({
      success: false,
      reason: INVALID_CREDENTIALS_REASON,
    });
  });

  it('returns user when FRANCHISEE is active', async () => {
    const userRepository = {
      findByEmail: vi.fn().mockResolvedValue(franchiseeUser),
    } as unknown as UserRepository;
    const passwordHasher = {
      compare: vi.fn().mockResolvedValue(true),
    } as unknown as PasswordHasher;
    const franchiseeRepository = {
      findByUserId: vi.fn().mockResolvedValue(activeFranchisee),
    } as unknown as FranchiseeRepository;

    const useCase = createUseCase({
      userRepository,
      passwordHasher,
      franchiseeRepository,
    });
    const result = await useCase.execute({
      email: 'franqueado@example.com',
      password: 'secret',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.user.role).toBe('FRANCHISEE');
    }
  });
});
