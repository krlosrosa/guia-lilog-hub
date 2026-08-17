import { Test } from '@nestjs/testing';

import { ConfirmEstablishmentCoverUseCase } from '~/modules/establishments/application/confirm-establishment-cover.use-case';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import {
  MEDIA_INVALID_TYPE_REASON,
  MEDIA_KEY_FORBIDDEN_REASON,
  MEDIA_OBJECT_NOT_FOUND_REASON,
} from '~/modules/media/domain/media-reason-codes';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

describe('ConfirmEstablishmentCoverUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';

  let useCase: ConfirmEstablishmentCoverUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  let validateUploadedObject: ReturnType<typeof vi.fn>;
  let deleteObject: ReturnType<typeof vi.fn>;

  const scopedInput = { establishmentId, ownerId, cityId };
  const coverKey = `establishments/${establishmentId}/cover/new-cover.jpg`;

  beforeEach(async () => {
    findById = vi.fn();
    save = vi.fn();
    validateUploadedObject = vi.fn().mockResolvedValue({ valid: true });
    deleteObject = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ConfirmEstablishmentCoverUseCase,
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

    useCase = moduleRef.get(ConfirmEstablishmentCoverUseCase);
  });

  it('persists cover storage key after validation', async () => {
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
      storageKey: coverKey,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.coverPhotoKey).toBe(coverKey);
    }
    expect(save).toHaveBeenCalledWith(establishment);
  });

  it('rejects storage keys outside establishment namespace', async () => {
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
      storageKey: 'establishments/other-id/cover/file.jpg',
    });

    expect(result).toEqual({
      success: false,
      reason: MEDIA_KEY_FORBIDDEN_REASON,
    });
    expect(validateUploadedObject).not.toHaveBeenCalled();
  });

  it('rejects logo keys when confirming cover', async () => {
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
      storageKey: `establishments/${establishmentId}/logo/file.jpg`,
    });

    expect(result).toEqual({
      success: false,
      reason: MEDIA_KEY_FORBIDDEN_REASON,
    });
  });

  it('does not persist when uploaded object is invalid', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria',
        slug: 'padaria',
      }),
    );
    validateUploadedObject.mockResolvedValue({
      valid: false,
      reason: MEDIA_OBJECT_NOT_FOUND_REASON,
    });

    const result = await useCase.execute({
      ...scopedInput,
      storageKey: coverKey,
    });

    expect(result).toEqual({
      success: false,
      reason: MEDIA_OBJECT_NOT_FOUND_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('deletes previous cover object when replacing', async () => {
    const previousKey = `establishments/${establishmentId}/cover/old-cover.jpg`;
    const establishment = new Establishment({
      id: establishmentId,
      ownerId,
      cityId,
      name: 'Padaria',
      slug: 'padaria',
      coverPhotoKey: previousKey,
    });

    findById.mockResolvedValue(establishment);

    await useCase.execute({
      ...scopedInput,
      storageKey: coverKey,
    });

    expect(deleteObject).toHaveBeenCalledWith(previousKey);
  });

  it('returns MEDIA_INVALID_TYPE when validation fails on mime', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria',
        slug: 'padaria',
      }),
    );
    validateUploadedObject.mockResolvedValue({
      valid: false,
      reason: MEDIA_INVALID_TYPE_REASON,
    });

    const result = await useCase.execute({
      ...scopedInput,
      storageKey: coverKey,
    });

    expect(result).toEqual({
      success: false,
      reason: MEDIA_INVALID_TYPE_REASON,
    });
  });
});
