import { Test } from '@nestjs/testing';

import { PatchEstablishmentHoursUseCase } from '~/modules/establishments/application/patch-establishment-hours.use-case';
import { BUSINESS_HOURS_INVALID_REASON } from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';

describe('PatchEstablishmentHoursUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';

  let useCase: PatchEstablishmentHoursUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;

  const scopedInput = {
    establishmentId,
    ownerId,
    cityId,
  };

  beforeEach(async () => {
    findById = vi.fn();
    save = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        PatchEstablishmentHoursUseCase,
        {
          provide: EstablishmentRepository,
          useValue: { findById, save },
        },
      ],
    }).compile();

    useCase = moduleRef.get(PatchEstablishmentHoursUseCase);
  });

  it('persists valid business hours without affecting completeness', async () => {
    const establishment = new Establishment({
      id: establishmentId,
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    findById.mockResolvedValue(establishment);

    const result = await useCase.execute({
      ...scopedInput,
      businessHours: {
        monday: { closed: true },
        tuesday: {
          intervals: [{ open: '08:00', close: '18:00' }],
        },
      },
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.businessHours).toEqual({
        monday: { closed: true },
        tuesday: {
          intervals: [{ open: '08:00', close: '18:00' }],
        },
      });
      expect(result.establishment.isComplete).toBe(false);
    }

    expect(save).toHaveBeenCalledWith(establishment);
  });

  it('returns BUSINESS_HOURS_INVALID for overlapping intervals', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria Central',
        slug: 'padaria-central',
      }),
    );

    const result = await useCase.execute({
      ...scopedInput,
      businessHours: {
        monday: {
          intervals: [
            { open: '08:00', close: '12:00' },
            { open: '11:00', close: '18:00' },
          ],
        },
      },
    });

    expect(result).toEqual({
      success: false,
      reason: BUSINESS_HOURS_INVALID_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });
});
