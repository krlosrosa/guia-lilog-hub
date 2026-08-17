import { ChangePasswordUseCase } from '~/modules/auth/application/change-password.use-case';
import type { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import {
  INVALID_CREDENTIALS_REASON,
  USER_NOT_FOUND_REASON,
} from '~/modules/auth/domain/auth-reason-codes';
import type { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';

describe('ChangePasswordUseCase', () => {
  const user = new User({
    id: 'user-1',
    email: 'admin@example.com',
    passwordHash: 'old-hash',
    role: 'SUPER_ADMIN',
    mustChangePassword: true,
  });

  it('returns USER_NOT_FOUND when user id is missing', async () => {
    const userRepository = {
      findById: vi.fn().mockResolvedValue(null),
    } as unknown as UserRepository;
    const passwordHasher = {} as PasswordHasher;

    const useCase = new ChangePasswordUseCase(userRepository, passwordHasher);
    const result = await useCase.execute({
      userId: 'missing',
      currentPassword: 'a',
      newPassword: 'b',
    });

    expect(result).toEqual({ success: false, reason: USER_NOT_FOUND_REASON });
  });

  it('returns INVALID_CREDENTIALS when current password is wrong', async () => {
    const userRepository = {
      findById: vi.fn().mockResolvedValue(user),
    } as unknown as UserRepository;
    const passwordHasher = {
      compare: vi.fn().mockResolvedValue(false),
    } as unknown as PasswordHasher;

    const useCase = new ChangePasswordUseCase(userRepository, passwordHasher);
    const result = await useCase.execute({
      userId: user.id,
      currentPassword: 'wrong',
      newPassword: 'new-secret',
    });

    expect(result).toEqual({
      success: false,
      reason: INVALID_CREDENTIALS_REASON,
    });
  });

  it('updates password and clears mustChangePassword', async () => {
    const userRepository = {
      findById: vi.fn().mockResolvedValue(user),
      save: vi.fn().mockImplementation(async (u: User) => u),
    } as unknown as UserRepository;
    const passwordHasher = {
      compare: vi.fn().mockResolvedValue(true),
      hash: vi.fn().mockResolvedValue('new-hash'),
    } as unknown as PasswordHasher;

    const useCase = new ChangePasswordUseCase(userRepository, passwordHasher);
    const result = await useCase.execute({
      userId: user.id,
      currentPassword: 'old',
      newPassword: 'new-secret',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.user.mustChangePassword).toBe(false);
    }
  });
});
