import { Test } from '@nestjs/testing';

import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';
import { CreateEstablishmentUseCase } from '~/modules/establishments/application/create-establishment.use-case';
import { PROFILE_PHONE_REQUIRED_REASON } from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';

describe('CreateEstablishmentUseCase', () => {
  const userId = '55555555-5555-4555-8555-555555555555';
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';

  let useCase: CreateEstablishmentUseCase;
  let findByUserId: ReturnType<typeof vi.fn>;
  let listSlugsByCity: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findByUserId = vi.fn();
    listSlugsByCity = vi.fn();
    save = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        CreateEstablishmentUseCase,
        {
          provide: EstablishmentRepository,
          useValue: { listSlugsByCity, save },
        },
        {
          provide: EstablishmentOwnerRepository,
          useValue: { findByUserId },
        },
      ],
    }).compile();

    useCase = moduleRef.get(CreateEstablishmentUseCase);
  });

  it('creates establishment with generated slug and isComplete=false', async () => {
    findByUserId.mockResolvedValue(
      new EstablishmentOwner({
        id: ownerId,
        userId,
        name: 'Owner Name',
        phone: '14999998888',
      }),
    );
    listSlugsByCity.mockResolvedValue([]);

    const result = await useCase.execute({
      userId,
      cityId,
      name: 'Padaria Central',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.name).toBe('Padaria Central');
      expect(result.establishment.slug).toBe('padaria-central');
      expect(result.establishment.isComplete).toBe(false);
      expect(result.establishment.ownerId).toBe(ownerId);
      expect(result.establishment.cityId).toBe(cityId);
    }

    expect(save).toHaveBeenCalledTimes(1);
  });

  it('disambiguates slug when name collides in city', async () => {
    findByUserId.mockResolvedValue(
      new EstablishmentOwner({
        id: ownerId,
        userId,
        name: 'Owner Name',
        phone: '14999998888',
      }),
    );
    listSlugsByCity.mockResolvedValue(['padaria-central']);

    const result = await useCase.execute({
      userId,
      cityId,
      name: 'Padaria Central',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.slug).toBe('padaria-central-2');
    }
  });

  it('returns PROFILE_PHONE_REQUIRED when owner has no phone', async () => {
    findByUserId.mockResolvedValue(
      new EstablishmentOwner({
        id: ownerId,
        userId,
        name: 'Owner Name',
      }),
    );

    const result = await useCase.execute({
      userId,
      cityId,
      name: 'Padaria Central',
    });

    expect(result).toEqual({
      success: false,
      reason: PROFILE_PHONE_REQUIRED_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('returns PROFILE_PHONE_REQUIRED when owner does not exist', async () => {
    findByUserId.mockResolvedValue(null);

    const result = await useCase.execute({
      userId,
      cityId,
      name: 'Padaria Central',
    });

    expect(result).toEqual({
      success: false,
      reason: PROFILE_PHONE_REQUIRED_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });
});
