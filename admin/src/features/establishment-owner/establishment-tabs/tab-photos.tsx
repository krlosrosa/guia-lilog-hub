'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  addEstablishmentGalleryPhoto,
  removeEstablishmentGalleryPhoto,
} from '~/actions/establishments.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import type {
  EstablishmentDetailDto,
  EstablishmentPhotoDto,
} from '~/features/establishment-owner/establishment.types';
import { uploadEstablishmentMedia, buildObjectPreviewUrl } from '~/features/establishment-owner/media/establishment-media.actions.client';
import { MEDIA_GALLERY_MAX_PHOTOS } from '~/features/establishment-owner/media/image-upload.validation';
import { PhotoGalleryGrid } from '~/features/establishment-owner/media/photo-gallery-grid';
import { OwnerFormSection } from '~/features/establishment-owner/owner-step-layout';

type GalleryPhotoItem = EstablishmentPhotoDto & {
  previewUrl?: string | null;
};

type TabPhotosProps = {
  establishment: EstablishmentDetailDto;
  photos: GalleryPhotoItem[];
  onPhotosChange: (photos: GalleryPhotoItem[]) => void;
};

export function TabPhotos({
  establishment,
  photos,
  onPhotosChange,
}: TabPhotosProps) {
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      for (const photo of photos) {
        if (photo.previewUrl) {
          URL.revokeObjectURL(photo.previewUrl);
        }
      }
    };
  }, [photos]);

  const handleAddFiles = useCallback(
    async (files: File[]) => {
      setUploading(true);
      setErrorMessage(null);

      try {
        let nextPhotos = [...photos];

        for (const file of files) {
          const { storageKey } = await uploadEstablishmentMedia({
            establishmentId: establishment.id,
            kind: 'gallery',
            file,
          });

          const addResult = await addEstablishmentGalleryPhoto({
            establishmentId: establishment.id,
            storageKey,
          });

          if (!addResult.ok) {
            throw new Error(addResult.error.message);
          }

          nextPhotos = [
            ...nextPhotos,
            {
              ...addResult.data,
              previewUrl: buildObjectPreviewUrl(file),
            },
          ];
        }

        onPhotosChange(nextPhotos);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível adicionar fotos à galeria.',
        );
      } finally {
        setUploading(false);
      }
    },
    [establishment.id, onPhotosChange, photos],
  );

  const handleRemovePhoto = useCallback(
    async (photoId: string) => {
      setUploading(true);
      setErrorMessage(null);

      try {
        const result = await removeEstablishmentGalleryPhoto({
          establishmentId: establishment.id,
          photoId,
        });

        if (!result.ok) {
          throw new Error(result.error.message);
        }

        onPhotosChange(photos.filter((photo) => photo.id !== photoId));
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível remover a foto.',
        );
      } finally {
        setUploading(false);
      }
    },
    [establishment.id, onPhotosChange, photos],
  );

  return (
    <OwnerFormSection
      title="Galeria de fotos"
      badge="optional"
      description={`Mostre o ambiente, produtos ou serviços — até ${MEDIA_GALLERY_MAX_PHOTOS} fotos.`}
    >
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <PhotoGalleryGrid
        photos={photos}
        uploading={uploading}
        onAddFiles={handleAddFiles}
        onRemovePhoto={handleRemovePhoto}
      />
    </OwnerFormSection>
  );
}
