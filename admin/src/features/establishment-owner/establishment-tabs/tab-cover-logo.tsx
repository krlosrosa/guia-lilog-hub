'use client';

import { useCallback, useEffect, useState } from 'react';

import { Alert, AlertDescription } from '~/components/ui/alert';
import type { EstablishmentDetailDto } from '~/features/establishment-owner/establishment.types';
import { ImageDropzone } from '~/features/establishment-owner/media/image-dropzone';
import { OwnerFormSection } from '~/features/establishment-owner/owner-step-layout';
import {
  buildObjectPreviewUrl,
  deleteCoverPhoto,
  deleteLogoPhoto,
  saveCoverPhoto,
  saveLogoPhoto,
} from '~/features/establishment-owner/media/establishment-media.actions.client';

type TabCoverLogoProps = {
  establishment: EstablishmentDetailDto;
  onSaved: (establishment: EstablishmentDetailDto) => void;
};

export function TabCoverLogo({ establishment, onSaved }: TabCoverLogoProps) {
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [coverUploading, setCoverUploading] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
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

  return (
    <OwnerFormSection
      title="Foto de capa e logo"
      badge="recommended"
      description="A capa aparece no topo da página do seu negócio. O logo identifica sua marca na listagem."
    >
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-5">
        <ImageDropzone
          label="Foto de capa"
          description="Imagem panorâmica do seu negócio — ideal 1200×400 px"
          hint="1200×400 px · JPEG, PNG ou WebP · até 5 MB"
          variant="cover"
          storageKey={establishment.coverPhotoKey}
          previewUrl={coverPreview}
          uploading={coverUploading}
          onSelectFile={handleCoverUpload}
          onRemove={
            establishment.coverPhotoKey || coverPreview
              ? handleCoverRemove
              : undefined
          }
        />

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <ImageDropzone
            label="Logo"
            description="Quadrado, fundo transparente se possível"
            hint="400×400 px · JPEG, PNG ou WebP · até 5 MB"
            variant="logo"
            storageKey={establishment.logoKey}
            previewUrl={logoPreview}
            uploading={logoUploading}
            onSelectFile={handleLogoUpload}
            onRemove={
              establishment.logoKey || logoPreview ? handleLogoRemove : undefined
            }
          />
          <p className="max-w-sm pb-1 text-xs leading-relaxed text-muted-foreground">
            O logo aparece sobre a capa e nos cards de busca. Prefira PNG com
            fundo transparente para melhor resultado.
          </p>
        </div>
      </div>
    </OwnerFormSection>
  );
}
