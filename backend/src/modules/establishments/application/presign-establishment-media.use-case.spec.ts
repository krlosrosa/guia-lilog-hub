import { Test } from '@nestjs/testing';

import { PresignEstablishmentMediaUseCase } from '~/modules/establishments/application/presign-establishment-media.use-case';
import { EstablishmentPhotoRepository } from '~/modules/establishments/domain/establishment-photo-repository.port';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import {
  MEDIA_INVALID_TYPE_REASON,
  MEDIA_QUOTA_EXCEEDED_REASON,
} from '~/modules/media/domain/media-reason-codes';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

describe('PresignEstablishmentMediaUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';

  let useCase: PresignEstablishmentMediaUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let countByEstablishmentId: ReturnType<typeof vi.fn>;
  let createPresignedUpload: ReturnType<typeof vi.fn>;

  const scopedInput = { establishmentId, ownerId, cityId };

  beforeEach(async () => {
    findById = vi.fn();
    countByEstablishmentId = vi.fn();
    createPresignedUpload = vi.fn().mockResolvedValue({
      uploadUrl: 'http://localhost:3002/api/v1/media/upload?token=abc',
      storageKey: `establishments/${establishmentId}/cover/key.jpg`,
      expiresAt: new Date(Date.now() + 900_000).toISOString(),
    });

    const moduleRef = await Test.createTestingModule({
      providers: [
        PresignEstablishmentMediaUseCase,
        {
          provide: EstablishmentRepository,
          useValue: { findById },
        },
        {
          provide: EstablishmentPhotoRepository,
          useValue: { countByEstablishmentId },
        },
        {
          provide: MediaStoragePort,
          useValue: { createPresignedUpload },
        },
      ],
    }).compile();

    useCase = moduleRef.get(PresignEstablishmentMediaUseCase);
  });

  it('returns presign data for cover upload', async () => {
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
      kind: 'cover',
      contentType: 'image/jpeg',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.presign.storageKey).toContain(`/cover/`);
      expect(result.presign.uploadUrl).toContain('/api/v1/media/upload');
    }
  });

  it('rejects invalid content type before tenant resolution', async () => {
    const result = await useCase.execute({
      ...scopedInput,
      kind: 'logo',
      contentType: 'application/pdf',
    });

    expect(result).toEqual({
      success: false,
      reason: MEDIA_INVALID_TYPE_REASON,
    });
    expect(findById).not.toHaveBeenCalled();
  });

  it('returns MEDIA_QUOTA_EXCEEDED when gallery is full', async () => {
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
      kind: 'gallery',
      contentType: 'image/png',
    });

    expect(result).toEqual({
      success: false,
      reason: MEDIA_QUOTA_EXCEEDED_REASON,
    });
    expect(createPresignedUpload).not.toHaveBeenCalled();
  });

  it('returns ESTABLISHMENT_NOT_FOUND for unknown establishment', async () => {
    findById.mockResolvedValue(null);

    const result = await useCase.execute({
      ...scopedInput,
      kind: 'cover',
      contentType: 'image/webp',
    });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_NOT_FOUND_REASON,
    });
  });

  it('returns ESTABLISHMENT_FORBIDDEN for cross-owner access', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId: '99999999-9999-4999-8999-999999999999',
        cityId,
        name: 'Padaria',
        slug: 'padaria',
      }),
    );

    const result = await useCase.execute({
      ...scopedInput,
      kind: 'cover',
      contentType: 'image/jpeg',
    });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_FORBIDDEN_REASON,
    });
  });
});
