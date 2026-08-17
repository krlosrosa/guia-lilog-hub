import { Test } from '@nestjs/testing';

import { ConfirmEstablishmentLogoUseCase } from '~/modules/establishments/application/confirm-establishment-logo.use-case';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import { MEDIA_KEY_FORBIDDEN_REASON } from '~/modules/media/domain/media-reason-codes';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

describe('ConfirmEstablishmentLogoUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';

  let useCase: ConfirmEstablishmentLogoUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  let validateUploadedObject: ReturnType<typeof vi.fn>;
  let deleteObject: ReturnType<typeof vi.fn>;

  const scopedInput = { establishmentId, ownerId, cityId };
  const logoKey = `establishments/${establishmentId}/logo/new-logo.png`;

  beforeEach(async () => {
    findById = vi.fn();
    save = vi.fn();
    validateUploadedObject = vi.fn().mockResolvedValue({ valid: true });
    deleteObject = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ConfirmEstablishmentLogoUseCase,
        {
          provide: EstablishmentRepository,
          useValue: { findById, save },
        },
        {
          provide: MediaStoragePort,
          useValue: { validateUploadedObject, deleteObject },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ConfirmEstablishmentLogoUseCase);
  });

  it('persists logo storage key after validation', async () => {
    const establishment = new Establishment({
      id: establishmentId,
      ownerId,
      cityId,
      name: 'Padaria',
      slug: 'padaria',
    });

    findById.mockResolvedValue(establishment);

    const result = await useCase.execute({
      ...scopedInput,
      storageKey: logoKey,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.logoKey).toBe(logoKey);
    }
    expect(save).toHaveBeenCalledWith(establishment);
  });

  it('rejects cover keys when confirming logo', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria',
        slug: 'padaria',
      }),
    );

    const result = await useCase.execute({
      ...scopedInput,
      storageKey: `establishments/${establishmentId}/cover/file.jpg`,
    });

    expect(result).toEqual({
      success: false,
      reason: MEDIA_KEY_FORBIDDEN_REASON,
    });
  });
});
