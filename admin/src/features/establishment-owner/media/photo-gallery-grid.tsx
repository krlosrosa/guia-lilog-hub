'use client';

import { ImagePlus, Loader2, Plus, Sparkles, X, ZoomIn } from 'lucide-react';
import { useId, useRef, useState } from 'react';

import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '~/components/ui/dialog';
import type { EstablishmentPhotoDto } from '~/features/establishment-owner/establishment.types';
import { resolveEstablishmentMediaPublicUrl } from '~/features/establishment-owner/media/establishment-media.helpers';
import {
  MEDIA_GALLERY_MAX_PHOTOS,
  mediaValidationErrorMessage,
  validateMediaFile,
} from '~/features/establishment-owner/media/image-upload.validation';
import { cn } from '~/lib/utils';

export type GalleryPhotoItem = EstablishmentPhotoDto & {
  previewUrl?: string | null;
  isPending?: boolean;
};

type PhotoGalleryGridProps = {
  photos: GalleryPhotoItem[];
  disabled?: boolean;
  uploading?: boolean;
  onAddFiles: (files: File[]) => void | Promise<void>;
  onRemovePhoto: (photoId: string) => void | Promise<void>;
};

const GALLERY_TIPS = [
  'Ambiente interno',
  'Fachada',
  'Produtos',
  'Equipe',
] as const;

export function PhotoGalleryGrid({
  photos,
  disabled = false,
  uploading = false,
  onAddFiles,
  onRemovePhoto,
}: PhotoGalleryGridProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<GalleryPhotoItem | null>(null);

  const canAddMore = photos.length < MEDIA_GALLERY_MAX_PHOTOS;
  const remainingSlots = MEDIA_GALLERY_MAX_PHOTOS - photos.length;
  const progressPercent = (photos.length / MEDIA_GALLERY_MAX_PHOTOS) * 100;
  const previewUrl = previewPhoto
    ? previewPhoto.previewUrl ??
      resolveEstablishmentMediaPublicUrl(previewPhoto.storageKey)
    : null;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) {
      return;
    }

    const selected = Array.from(fileList).slice(0, remainingSlots);
    const validFiles: File[] = [];

    for (const file of selected) {
      const validationError = validateMediaFile(file);
      if (validationError) {
        setErrorMessage(mediaValidationErrorMessage(validationError));
        return;
      }
      validFiles.push(file);
    }

    setErrorMessage(null);
    await onAddFiles(validFiles);
  };

  const openPicker = () => {
    if (!disabled && !uploading && canAddMore) {
      inputRef.current?.click();
    }
  };

  const bindDropZone = {
    onDragOver: (event: React.DragEvent) => {
      event.preventDefault();
      if (!disabled && !uploading && canAddMore) {
        setIsDragging(true);
      }
    },
    onDragLeave: (event: React.DragEvent) => {
      event.preventDefault();
      setIsDragging(false);
    },
    onDrop: (event: React.DragEvent) => {
      event.preventDefault();
      setIsDragging(false);
      if (disabled || uploading || !canAddMore) {
        return;
      }
      void handleFiles(event.dataTransfer.files);
    },
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {photos.length}
            </span>
            <span className="text-sm text-muted-foreground">
              / {MEDIA_GALLERY_MAX_PHOTOS} fotos
            </span>
          </div>
          <div
            className="owner-media-progress-track h-2 w-40 overflow-hidden rounded-full sm:w-52"
            role="progressbar"
            aria-valuenow={photos.length}
            aria-valuemin={0}
            aria-valuemax={MEDIA_GALLERY_MAX_PHOTOS}
            aria-label={`${photos.length} de ${MEDIA_GALLERY_MAX_PHOTOS} fotos na galeria`}
          >
            <div
              className="owner-media-progress-fill h-full rounded-full transition-all duration-500 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {canAddMore ? (
          <Button
            type="button"
            className="gap-2 rounded-xl shadow-sm"
            disabled={disabled || uploading}
            onClick={openPicker}
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" aria-hidden="true" />
            )}
            {uploading ? 'Enviando…' : 'Adicionar fotos'}
          </Button>
        ) : (
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            Galeria completa
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Ideias:
        </span>
        {GALLERY_TIPS.map((tip) => (
          <span
            key={tip}
            className="rounded-full border border-border bg-muted/30 px-2.5 py-0.5 text-xs text-muted-foreground"
          >
            {tip}
          </span>
        ))}
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        disabled={disabled || uploading}
        onChange={(event) => {
          void handleFiles(event.target.files);
          event.target.value = '';
        }}
      />

      {photos.length === 0 ? (
        <button
          type="button"
          className={cn(
            'owner-media-dropzone flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isDragging
              ? 'scale-[1.01] border-primary bg-primary/5 text-primary shadow-md'
              : 'border-border bg-muted/15 text-muted-foreground hover:border-primary/50 hover:bg-muted/30',
            (disabled || uploading) && 'pointer-events-none opacity-60',
          )}
          aria-labelledby={inputId}
          disabled={disabled || uploading}
          onClick={openPicker}
          {...bindDropZone}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            {uploading ? (
              <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden="true" />
            ) : (
              <ImagePlus className="h-7 w-7 text-primary" aria-hidden="true" />
            )}
          </span>
          <div className="space-y-1">
            <p className="text-base font-semibold text-foreground">
              {uploading ? 'Enviando suas fotos…' : 'Arraste fotos aqui'}
            </p>
            <p className="max-w-sm text-sm text-muted-foreground">
              ou clique para escolher · JPEG, PNG ou WebP · até 5 MB cada
            </p>
          </div>
        </button>
      ) : (
        <div
          className={cn(
            'relative rounded-2xl border border-border/80 bg-muted/10 p-3 transition-colors sm:p-4',
            isDragging && 'border-primary bg-primary/5 ring-2 ring-primary/20',
          )}
          {...bindDropZone}
        >
          {isDragging ? (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-primary/10 backdrop-blur-[1px]">
              <p className="rounded-full bg-background px-4 py-2 text-sm font-semibold text-primary shadow-md">
                Solte para adicionar · {remainingSlots}{' '}
                {remainingSlots === 1 ? 'vaga' : 'vagas'}
              </p>
            </div>
          ) : null}

          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
            {photos.map((photo, index) => {
              const displayUrl =
                photo.previewUrl ??
                resolveEstablishmentMediaPublicUrl(photo.storageKey);
              const isPending = photo.isPending === true;

              return (
                <li
                  key={photo.id}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-muted/30 shadow-sm"
                >
                  {displayUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={displayUrl}
                      alt=""
                      className={cn(
                        'h-full w-full object-cover',
                        isPending && 'opacity-80',
                      )}
                    />
                  ) : null}

                  <span className="absolute left-2 top-2 rounded-md bg-background/85 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-foreground shadow-sm backdrop-blur-sm">
                    {index + 1}
                  </span>

                  {isPending ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/50 backdrop-blur-[1px]">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
                      <span className="text-xs font-medium text-foreground">Enviando…</span>
                    </div>
                  ) : (
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-gradient-to-t from-neutral-950/70 to-transparent p-2 pt-8 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className="h-8 w-8 rounded-lg bg-background/95 shadow-sm"
                        aria-label={`Ampliar foto ${index + 1}`}
                        disabled={disabled || uploading}
                        onClick={() => setPreviewPhoto(photo)}
                      >
                        <ZoomIn className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className="h-8 w-8 rounded-lg bg-background/95 shadow-sm"
                        aria-label={`Remover foto ${index + 1}`}
                        disabled={disabled || uploading}
                        onClick={() => {
                          void onRemovePhoto(photo.id);
                        }}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}

            {canAddMore ? (
              <li>
                <button
                  type="button"
                  className={cn(
                    'owner-media-dropzone flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-3 py-4 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    'border-border/80 bg-background/50 hover:border-primary/50 hover:bg-primary/5',
                    (disabled || uploading) && 'pointer-events-none opacity-60',
                  )}
                  aria-labelledby={inputId}
                  disabled={disabled || uploading}
                  onClick={openPicker}
                >
                  {uploading ? (
                    <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
                  ) : (
                    <Plus className="h-5 w-5 text-primary" aria-hidden="true" />
                  )}
                  <span className="text-xs font-semibold text-foreground">
                    {uploading ? 'Enviando…' : 'Adicionar'}
                  </span>
                </button>
              </li>
            ) : null}
          </ul>
        </div>
      )}

      {errorMessage ? (
        <p className="text-sm text-destructive" role="alert">
          {errorMessage}
        </p>
      ) : null}

      <Dialog
        open={previewPhoto != null}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewPhoto(null);
          }
        }}
      >
        <DialogContent className="max-w-3xl gap-0 overflow-hidden border-0 p-0 sm:rounded-2xl">
          <DialogTitle className="sr-only">Visualizar foto da galeria</DialogTitle>
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt=""
              className="max-h-[80vh] w-full object-contain bg-neutral-950"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
