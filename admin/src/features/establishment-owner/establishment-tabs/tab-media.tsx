'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  addEstablishmentGalleryPhoto,
  removeEstablishmentGalleryPhoto,
} from '~/actions/establishments.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import type { EstablishmentDetailDto } from '~/features/establishment-owner/establishment.types';
import { EstablishmentBrandEditor } from '~/features/establishment-owner/media/establishment-brand-editor';
import {
  buildObjectPreviewUrl,
  deleteCoverPhoto,
  deleteLogoPhoto,
  saveCoverPhoto,
  saveLogoPhoto,
  uploadEstablishmentMedia,
} from '~/features/establishment-owner/media/establishment-media.actions.client';
import { MEDIA_GALLERY_MAX_PHOTOS } from '~/features/establishment-owner/media/image-upload.validation';
import {
  PhotoGalleryGrid,
  type GalleryPhotoItem,
} from '~/features/establishment-owner/media/photo-gallery-grid';
import {
  OwnerFormDivider,
  OwnerFormSection,
  OwnerInfoBanner,
} from '~/features/establishment-owner/owner-step-layout';

type TabMediaProps = {
  establishment: EstablishmentDetailDto;
  photos: GalleryPhotoItem[];
  onSaved: (establishment: EstablishmentDetailDto) => void;
  onPhotosChange: (photos: GalleryPhotoItem[]) => void;
};

function createPendingPhoto(file: File, index: number): GalleryPhotoItem {
  return {
    id: `pending-${Date.now()}-${index}`,
    storageKey: '',
    sortOrder: 0,
    previewUrl: buildObjectPreviewUrl(file),
    isPending: true,
  };
}

export function TabMedia({
  establishment,
  photos,
  onSaved,
  onPhotosChange,
}: TabMediaProps) {
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [coverUploading, setCoverUploading] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (coverPreview) {
        URL.revokeObjectURL(coverPreview);
      }
      if (logoPreview) {
        URL.revokeObjectURL(logoPreview);
      }
    };
  }, [coverPreview, logoPreview]);

  const handleCoverUpload = useCallback(
    async (file: File) => {
      setCoverUploading(true);
      setErrorMessage(null);
      const preview = buildObjectPreviewUrl(file);
      setCoverPreview(preview);

      try {
        const updated = await saveCoverPhoto({
          establishmentId: establishment.id,
          file,
        });
        onSaved(updated);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível enviar a foto de capa.',
        );
        setCoverPreview(null);
      } finally {
        setCoverUploading(false);
      }
    },
    [establishment.id, onSaved],
  );

  const handleLogoUpload = useCallback(
    async (file: File) => {
      setLogoUploading(true);
      setErrorMessage(null);
      const preview = buildObjectPreviewUrl(file);
      setLogoPreview(preview);

      try {
        const updated = await saveLogoPhoto({
          establishmentId: establishment.id,
          file,
        });
        onSaved(updated);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível enviar o logo.',
        );
        setLogoPreview(null);
      } finally {
        setLogoUploading(false);
      }
    },
    [establishment.id, onSaved],
  );

  const handleCoverRemove = useCallback(async () => {
    setCoverUploading(true);
    setErrorMessage(null);

    try {
      const updated = await deleteCoverPhoto(establishment.id);
      setCoverPreview(null);
      onSaved(updated);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível remover a foto de capa.',
      );
    } finally {
      setCoverUploading(false);
    }
  }, [establishment.id, onSaved]);

  const handleLogoRemove = useCallback(async () => {
    setLogoUploading(true);
    setErrorMessage(null);

    try {
      const updated = await deleteLogoPhoto(establishment.id);
      setLogoPreview(null);
      onSaved(updated);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível remover o logo.',
      );
    } finally {
      setLogoUploading(false);
    }
  }, [establishment.id, onSaved]);

  const handleAddFiles = useCallback(
    async (files: File[]) => {
      setGalleryUploading(true);
      setErrorMessage(null);

      const pendingPhotos = files.map((file, index) =>
        createPendingPhoto(file, index),
      );
      const basePhotos = photos;
      let currentPhotos = [...basePhotos, ...pendingPhotos];
      onPhotosChange(currentPhotos);

      try {
        const confirmedPhotos = [...basePhotos];

        for (const [index, file] of files.entries()) {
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

          confirmedPhotos.push({
            ...addResult.data,
            previewUrl: buildObjectPreviewUrl(file),
          });

          currentPhotos = [
            ...confirmedPhotos,
            ...pendingPhotos.slice(index + 1),
          ];
          onPhotosChange(currentPhotos);
        }
      } catch (error) {
        onPhotosChange(basePhotos);
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível adicionar fotos à galeria.',
        );
      } finally {
        setGalleryUploading(false);
      }
    },
    [establishment.id, onPhotosChange, photos],
  );

  const handleRemovePhoto = useCallback(
    async (photoId: string) => {
      if (photoId.startsWith('pending-')) {
        onPhotosChange(photos.filter((photo) => photo.id !== photoId));
        return;
      }

      setGalleryUploading(true);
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
        setGalleryUploading(false);
      }
    },
    [establishment.id, onPhotosChange, photos],
  );

  return (
    <div className="space-y-0">
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <OwnerFormSection
        title="Identidade visual"
        badge="recommended"
        description="Como seu negócio aparece na página pública e nos resultados de busca."
      >
        <EstablishmentBrandEditor
          establishmentName={establishment.name}
          coverStorageKey={establishment.coverPhotoKey}
          logoStorageKey={establishment.logoKey}
          coverPreviewUrl={coverPreview}
          logoPreviewUrl={logoPreview}
          coverUploading={coverUploading}
          logoUploading={logoUploading}
          onSelectCover={handleCoverUpload}
          onSelectLogo={handleLogoUpload}
          onRemoveCover={
            establishment.coverPhotoKey || coverPreview
              ? handleCoverRemove
              : undefined
          }
          onRemoveLogo={
            establishment.logoKey || logoPreview ? handleLogoRemove : undefined
          }
        />
      </OwnerFormSection>

      <OwnerFormDivider />

      <OwnerFormSection
        title="Galeria"
        badge="optional"
        description={`Até ${MEDIA_GALLERY_MAX_PHOTOS} fotos do ambiente, produtos ou serviços.`}
      >
        <OwnerInfoBanner className="mb-1">
          <p>
            Fotos autênticas geram mais confiança. Evite imagens genéricas da
            internet — mostre o que torna seu negócio único.
          </p>
        </OwnerInfoBanner>

        <PhotoGalleryGrid
          photos={photos}
          uploading={galleryUploading}
          onAddFiles={handleAddFiles}
          onRemovePhoto={handleRemovePhoto}
        />
      </OwnerFormSection>
    </div>
  );
}
