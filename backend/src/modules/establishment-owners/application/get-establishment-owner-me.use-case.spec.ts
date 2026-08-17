import { Test } from '@nestjs/testing';

import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { GetEstablishmentOwnerMeUseCase } from '~/modules/establishment-owners/application/get-establishment-owner-me.use-case';
import { ESTABLISHMENT_OWNER_NOT_FOUND_REASON } from '~/modules/establishment-owners/domain/establishment-owner-reason-codes';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';

describe('GetEstablishmentOwnerMeUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const userId = '22222222-2222-4222-8222-222222222222';

  let useCase: GetEstablishmentOwnerMeUseCase;
  let findByUserId: ReturnType<typeof vi.fn>;
  let findUserById: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findByUserId = vi.fn();
    findUserById = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        GetEstablishmentOwnerMeUseCase,
        {
          provide: EstablishmentOwnerRepository,
          useValue: { findByUserId },
        },
        {
          provide: UserRepository,
          useValue: { findById: findUserById },
        },
      ],
    }).compile();

    useCase = moduleRef.get(GetEstablishmentOwnerMeUseCase);
  });

  it('returns profile with name, email, phone and profileComplete', async () => {
    const owner = new EstablishmentOwner({
      id: ownerId,
      userId,
      name: 'Owner Name',
      phone: '11987654321',
    });
    const user = User.createGoogleOwner({
      email: 'owner@example.com',
      externalId: 'google-sub',
    });

    findByUserId.mockResolvedValue(owner);
    findUserById.mockResolvedValue(user);

    const result = await useCase.execute({ userId });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.profile).toEqual({
        name: 'Owner Name',
        email: 'owner@example.com',
        phone: '11987654321',
        profileComplete: true,
      });
    }
  });

  it('returns profileComplete false when phone is missing', async () => {
    const owner = EstablishmentOwner.createNew({
      userId,
      name: 'Owner Name',
    });
    const user = User.createGoogleOwner({
      email: 'owner@example.com',
      externalId: 'google-sub',
    });

    findByUserId.mockResolvedValue(owner);
    findUserById.mockResolvedValue(user);

    const result = await useCase.execute({ userId });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.profile).toEqual({
        name: 'Owner Name',
        email: 'owner@example.com',
        phone: null,
        profileComplete: false,
      });
    }
  });

  it('returns ESTABLISHMENT_OWNER_NOT_FOUND when owner does not exist', async () => {
    findByUserId.mockResolvedValue(null);

    const result = await useCase.execute({ userId });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_OWNER_NOT_FOUND_REASON,
    });
  });

  it('returns ESTABLISHMENT_OWNER_NOT_FOUND when linked user does not exist', async () => {
    findByUserId.mockResolvedValue(
      EstablishmentOwner.createNew({ userId, name: 'Owner Name' }),
    );
    findUserById.mockResolvedValue(null);

    const result = await useCase.execute({ userId });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_OWNER_NOT_FOUND_REASON,
    });
  });
});
