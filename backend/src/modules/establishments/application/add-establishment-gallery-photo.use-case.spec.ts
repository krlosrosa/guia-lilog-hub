import { Test } from '@nestjs/testing';

import { AddEstablishmentGalleryPhotoUseCase } from '~/modules/establishments/application/add-establishment-gallery-photo.use-case';
import { EstablishmentPhotoRepository } from '~/modules/establishments/domain/establishment-photo-repository.port';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import {
  MEDIA_OBJECT_NOT_FOUND_REASON,
  MEDIA_QUOTA_EXCEEDED_REASON,
} from '~/modules/media/domain/media-reason-codes';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

describe('AddEstablishmentGalleryPhotoUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';

  let useCase: AddEstablishmentGalleryPhotoUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let countByEstablishmentId: ReturnType<typeof vi.fn>;
  let create: ReturnType<typeof vi.fn>;
  let validateUploadedObject: ReturnType<typeof vi.fn>;

  const scopedInput = { establishmentId, ownerId, cityId };
  const galleryKey = `establishments/${establishmentId}/gallery/photo.webp`;

  beforeEach(async () => {
    findById = vi.fn();
    countByEstablishmentId = vi.fn().mockResolvedValue(3);
    create = vi.fn().mockResolvedValue({
      id: '77777777-7777-4777-8777-777777777777',
      establishmentId,
      storageKey: galleryKey,
      sortOrder: 3,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    validateUploadedObject = vi.fn().mockResolvedValue({ valid: true });

    const moduleRef = await Test.createTestingModule({
      providers: [
        AddEstablishmentGalleryPhotoUseCase,
        {
          provide: EstablishmentRepository,
          useValue: { findById },
        },
        {
          provide: EstablishmentPhotoRepository,
          useValue: { countByEstablishmentId, create },
        },
        {
          provide: MediaStoragePort,
          useValue: { validateUploadedObject },
        },
      ],
    }).compile();

    useCase = moduleRef.get(AddEstablishmentGalleryPhotoUseCase);
  });

  it('adds gallery photo with next sort order', async () => {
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
      storageKey: galleryKey,
    });

    expect(result.success).toBe(true);
    expect(create).toHaveBeenCalledWith({
      establishmentId,
      storageKey: galleryKey,
      sortOrder: 3,
    });
  });

  it('rejects 11th gallery photo with MEDIA_QUOTA_EXCEEDED', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria',
        slug: 'padaria',
      }),
    );
    countByEstablishmentId.mockResolvedValue(10);

    const result = await useCase.execute({
      ...scopedInput,
      storageKey: galleryKey,
    });

    expect(result).toEqual({
      success: false,
      reason: MEDIA_QUOTA_EXCEEDED_REASON,
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('does not persist when uploaded object is missing', async () => {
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
      storageKey: galleryKey,
    });

    expect(result).toEqual({
      success: false,
      reason: MEDIA_OBJECT_NOT_FOUND_REASON,
    });
    expect(create).not.toHaveBeenCalled();
  });
});
