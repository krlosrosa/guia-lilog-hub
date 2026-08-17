import { GoogleLoginUseCase } from '~/modules/auth/application/google-login.use-case';
import type { GoogleTokenVerifier } from '~/modules/auth/application/google-token-verifier.port';
import {
  ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON,
  GOOGLE_TOKEN_INVALID_REASON,
  INVALID_CREDENTIALS_REASON,
} from '~/modules/auth/domain/auth-reason-codes';
import type { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import type { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';

const GOOGLE_SUB = 'google-sub-123';
const OWNER_EMAIL = 'owner@example.com';
const ID_TOKEN = 'mock-id-token';

describe('GoogleLoginUseCase', () => {
  const verifiedPayload = {
    sub: GOOGLE_SUB,
    email: OWNER_EMAIL,
    emailVerified: true,
    name: 'Owner Name',
  };

  function createUseCase(deps: {
    googleTokenVerifier: GoogleTokenVerifier;
    userRepository: UserRepository;
    establishmentOwnerRepository: EstablishmentOwnerRepository;
  }) {
    return new GoogleLoginUseCase(
      deps.googleTokenVerifier,
      deps.userRepository,
      deps.establishmentOwnerRepository,
    );
  }

  it('returns GOOGLE_TOKEN_INVALID when token verification throws', async () => {
    const googleTokenVerifier = {
      verify: vi.fn().mockRejectedValue(new Error('invalid token')),
    } as unknown as GoogleTokenVerifier;
    const userRepository = {
      findByEmail: vi.fn(),
      save: vi.fn(),
    } as unknown as UserRepository;
    const establishmentOwnerRepository = {
      findByUserId: vi.fn(),
      save: vi.fn(),
    } as unknown as EstablishmentOwnerRepository;

    const useCase = createUseCase({
      googleTokenVerifier,
      userRepository,
      establishmentOwnerRepository,
    });
    const result = await useCase.execute({ idToken: ID_TOKEN });

    expect(result).toEqual({
      success: false,
      reason: GOOGLE_TOKEN_INVALID_REASON,
    });
  });

  it('returns GOOGLE_TOKEN_INVALID when email is not verified', async () => {
    const googleTokenVerifier = {
      verify: vi.fn().mockResolvedValue({
        ...verifiedPayload,
        emailVerified: false,
      }),
    } as unknown as GoogleTokenVerifier;

    const useCase = createUseCase({
      googleTokenVerifier,
      userRepository: { findByEmail: vi.fn(), save: vi.fn() } as unknown as UserRepository,
      establishmentOwnerRepository: {
        findByUserId: vi.fn(),
        save: vi.fn(),
      } as unknown as EstablishmentOwnerRepository,
    });
    const result = await useCase.execute({ idToken: ID_TOKEN });

    expect(result).toEqual({
      success: false,
      reason: GOOGLE_TOKEN_INVALID_REASON,
    });
  });

  it('returns role conflict when email belongs to SUPER_ADMIN', async () => {
    const existingUser = new User({
      email: OWNER_EMAIL,
      passwordHash: 'hash',
      role: 'SUPER_ADMIN',
    });

    const googleTokenVerifier = {
      verify: vi.fn().mockResolvedValue(verifiedPayload),
    } as unknown as GoogleTokenVerifier;
    const userRepository = {
      findByEmail: vi.fn().mockResolvedValue(existingUser),
      save: vi.fn(),
    } as unknown as UserRepository;

    const useCase = createUseCase({
      googleTokenVerifier,
      userRepository,
      establishmentOwnerRepository: {
        findByUserId: vi.fn(),
        save: vi.fn(),
      } as unknown as EstablishmentOwnerRepository,
    });
    const result = await useCase.execute({ idToken: ID_TOKEN });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON,
    });
  });

  it('returns role conflict when email belongs to FRANCHISEE', async () => {
    const existingUser = new User({
      email: OWNER_EMAIL,
      passwordHash: 'hash',
      role: 'FRANCHISEE',
    });

    const googleTokenVerifier = {
      verify: vi.fn().mockResolvedValue(verifiedPayload),
    } as unknown as GoogleTokenVerifier;
    const userRepository = {
      findByEmail: vi.fn().mockResolvedValue(existingUser),
      save: vi.fn(),
    } as unknown as UserRepository;

    const useCase = createUseCase({
      googleTokenVerifier,
      userRepository,
      establishmentOwnerRepository: {
        findByUserId: vi.fn(),
        save: vi.fn(),
      } as unknown as EstablishmentOwnerRepository,
    });
    const result = await useCase.execute({ idToken: ID_TOKEN });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON,
    });
  });

  it('returns INVALID_CREDENTIALS when establishment owner is inactive', async () => {
    const existingUser = User.createGoogleOwner({
      email: OWNER_EMAIL,
      externalId: GOOGLE_SUB,
    });
    const inactiveOwner = new EstablishmentOwner({
      userId: existingUser.id,
      name: 'Owner Name',
      isActive: false,
    });

    const googleTokenVerifier = {
      verify: vi.fn().mockResolvedValue(verifiedPayload),
    } as unknown as GoogleTokenVerifier;
    const userRepository = {
      findByEmail: vi.fn().mockResolvedValue(existingUser),
      save: vi.fn(),
    } as unknown as UserRepository;
    const establishmentOwnerRepository = {
      findByUserId: vi.fn().mockResolvedValue(inactiveOwner),
      save: vi.fn(),
    } as unknown as EstablishmentOwnerRepository;

    const useCase = createUseCase({
      googleTokenVerifier,
      userRepository,
      establishmentOwnerRepository,
    });
    const result = await useCase.execute({ idToken: ID_TOKEN });

    expect(result).toEqual({
      success: false,
      reason: INVALID_CREDENTIALS_REASON,
    });
  });

  it('creates user and establishment owner on first login', async () => {
    const googleTokenVerifier = {
      verify: vi.fn().mockResolvedValue(verifiedPayload),
    } as unknown as GoogleTokenVerifier;
    const userRepository = {
      findByEmail: vi.fn().mockResolvedValue(null),
      save: vi.fn(async (user: User) => user),
    } as unknown as UserRepository;
    const establishmentOwnerRepository = {
      findByUserId: vi.fn(),
      save: vi.fn(async (owner: EstablishmentOwner) => owner),
    } as unknown as EstablishmentOwnerRepository;

    const useCase = createUseCase({
      googleTokenVerifier,
      userRepository,
      establishmentOwnerRepository,
    });
    const result = await useCase.execute({ idToken: ID_TOKEN });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.user.email).toBe(OWNER_EMAIL);
      expect(result.user.role).toBe('ESTABLISHMENT_OWNER');
      expect(result.user.mustChangePassword).toBe(false);
    }

    expect(userRepository.save).toHaveBeenCalledTimes(1);
    const savedUser = vi.mocked(userRepository.save).mock.calls[0]?.[0] as User;
    expect(savedUser.authProvider).toBe('GOOGLE');
    expect(savedUser.passwordHash).toBeNull();
    expect(savedUser.externalId).toBe(GOOGLE_SUB);

    expect(establishmentOwnerRepository.save).toHaveBeenCalledTimes(1);
    const savedOwner = vi.mocked(establishmentOwnerRepository.save).mock
      .calls[0]?.[0] as EstablishmentOwner;
    expect(savedOwner.name).toBe('Owner Name');
    expect(savedOwner.userId).toBe(savedUser.id);
  });

  it('reuses existing ESTABLISHMENT_OWNER on second login', async () => {
    const existingUser = User.createGoogleOwner({
      email: OWNER_EMAIL,
      externalId: GOOGLE_SUB,
    });
    const activeOwner = EstablishmentOwner.createNew({
      userId: existingUser.id,
      name: 'Owner Name',
    });

    const googleTokenVerifier = {
      verify: vi.fn().mockResolvedValue(verifiedPayload),
    } as unknown as GoogleTokenVerifier;
    const userRepository = {
      findByEmail: vi.fn().mockResolvedValue(existingUser),
      save: vi.fn(async (user: User) => user),
    } as unknown as UserRepository;
    const establishmentOwnerRepository = {
      findByUserId: vi.fn().mockResolvedValue(activeOwner),
      save: vi.fn(),
    } as unknown as EstablishmentOwnerRepository;

    const useCase = createUseCase({
      googleTokenVerifier,
      userRepository,
      establishmentOwnerRepository,
    });
    const result = await useCase.execute({ idToken: ID_TOKEN });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.user.id).toBe(existingUser.id);
      expect(result.user.role).toBe('ESTABLISHMENT_OWNER');
    }

    expect(userRepository.save).not.toHaveBeenCalled();
    expect(establishmentOwnerRepository.save).not.toHaveBeenCalled();
  });
});

