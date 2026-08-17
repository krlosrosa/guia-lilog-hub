import { Test } from '@nestjs/testing';

import { RemoveEstablishmentGalleryPhotoUseCase } from '~/modules/establishments/application/remove-establishment-gallery-photo.use-case';
import { EstablishmentPhotoRepository } from '~/modules/establishments/domain/establishment-photo-repository.port';
import {
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

describe('RemoveEstablishmentGalleryPhotoUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';
  const photoId = '77777777-7777-4777-8777-777777777777';

  let useCase: RemoveEstablishmentGalleryPhotoUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let findPhotoById: ReturnType<typeof vi.fn>;
  let deleteById: ReturnType<typeof vi.fn>;
  let deleteObject: ReturnType<typeof vi.fn>;

  const scopedInput = { establishmentId, ownerId, cityId, photoId };

  beforeEach(async () => {
    findById = vi.fn();
    findPhotoById = vi.fn();
    deleteById = vi.fn();
    deleteObject = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        RemoveEstablishmentGalleryPhotoUseCase,
        {
          provide: EstablishmentRepository,
          useValue: { findById },
        },
        {
          provide: EstablishmentPhotoRepository,
          useValue: {
            findById: findPhotoById,
            deleteById,
          },
        },
        {
          provide: MediaStoragePort,
          useValue: { deleteObject },
        },
      ],
    }).compile();

    useCase = moduleRef.get(RemoveEstablishmentGalleryPhotoUseCase);
  });

  it('removes gallery photo and deletes storage object', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria',
        slug: 'padaria',
      }),
    );
    findPhotoById.mockResolvedValue({
      id: photoId,
      establishmentId,
      storageKey: `establishments/${establishmentId}/gallery/a.jpg`,
      sortOrder: 0,
      createdAt: new Date(),
    });

    const result = await useCase.execute(scopedInput);

    expect(result).toEqual({ success: true });
    expect(deleteById).toHaveBeenCalledWith(photoId);
    expect(deleteObject).toHaveBeenCalledWith(
      `establishments/${establishmentId}/gallery/a.jpg`,
    );
  });

  it('returns ESTABLISHMENT_NOT_FOUND when photo is missing', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria',
        slug: 'padaria',
      }),
    );
    findPhotoById.mockResolvedValue(null);

    const result = await useCase.execute(scopedInput);

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_NOT_FOUND_REASON,
    });
    expect(deleteById).not.toHaveBeenCalled();
  });

  it('returns ESTABLISHMENT_NOT_FOUND when photo belongs to another establishment', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria',
        slug: 'padaria',
      }),
    );
    findPhotoById.mockResolvedValue({
      id: photoId,
      establishmentId: '99999999-9999-4999-8999-999999999999',
      storageKey: 'establishments/other/gallery/a.jpg',
      sortOrder: 0,
      createdAt: new Date(),
    });

    const result = await useCase.execute(scopedInput);

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_NOT_FOUND_REASON,
    });
  });
});
