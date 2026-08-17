import { Test } from '@nestjs/testing';

import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { PatchEstablishmentOwnerMeUseCase } from '~/modules/establishment-owners/application/patch-establishment-owner-me.use-case';
import { ESTABLISHMENT_OWNER_NOT_FOUND_REASON } from '~/modules/establishment-owners/domain/establishment-owner-reason-codes';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';

describe('PatchEstablishmentOwnerMeUseCase', () => {
  const userId = '22222222-2222-4222-8222-222222222222';
  let existing: EstablishmentOwner;

  let useCase: PatchEstablishmentOwnerMeUseCase;
  let findByUserId: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  let findUserById: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    existing = EstablishmentOwner.createNew({
      userId,
      name: 'Owner Name',
    });

    findByUserId = vi.fn();
    save = vi.fn(async (owner: EstablishmentOwner) => owner);
    findUserById = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        PatchEstablishmentOwnerMeUseCase,
        {
          provide: EstablishmentOwnerRepository,
          useValue: { findByUserId, save },
        },
        {
          provide: UserRepository,
          useValue: { findById: findUserById },
        },
      ],
    }).compile();

    useCase = moduleRef.get(PatchEstablishmentOwnerMeUseCase);
  });

  it('updates phone and returns profileComplete true', async () => {
    const user = User.createGoogleOwner({
      email: 'owner@example.com',
      externalId: 'google-sub',
    });

    findByUserId.mockResolvedValue(existing);
    findUserById.mockResolvedValue(user);

    const result = await useCase.execute({
      userId,
      phone: '(11) 98765-4321',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.profile).toEqual({
        name: 'Owner Name',
        email: 'owner@example.com',
        phone: '11987654321',
        profileComplete: true,
      });
    }
    expect(save).toHaveBeenCalledWith(existing);
  });

  it('rejects invalid phone via BrazilianPhone validation', async () => {
    const user = User.createGoogleOwner({
      email: 'owner@example.com',
      externalId: 'google-sub',
    });

    findByUserId.mockResolvedValue(existing);
    findUserById.mockResolvedValue(user);

    await expect(
      useCase.execute({
        userId,
        phone: '123',
      }),
    ).rejects.toThrow();

    expect(save).not.toHaveBeenCalled();
  });

  it('returns ESTABLISHMENT_OWNER_NOT_FOUND when owner does not exist', async () => {
    findByUserId.mockResolvedValue(null);

    const result = await useCase.execute({
      userId,
      phone: '11987654321',
    });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_OWNER_NOT_FOUND_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });
});
