'use client';

import { ImagePlus, Loader2, Upload, X } from 'lucide-react';
import { useCallback, useId, useRef, useState } from 'react';

import { Button } from '~/components/ui/button';
import { resolveEstablishmentMediaPublicUrl } from '~/features/establishment-owner/media/establishment-media.helpers';
import {
  mediaValidationErrorMessage,
  validateMediaFile,
} from '~/features/establishment-owner/media/image-upload.validation';
import { cn } from '~/lib/utils';

type ImageDropzoneProps = {
  label: string;
  description?: string;
  hint?: string;
  accept?: string;
  variant?: 'cover' | 'logo';
  storageKey?: string | null;
  previewUrl?: string | null;
  disabled?: boolean;
  uploading?: boolean;
  onSelectFile: (file: File) => void | Promise<void>;
  onRemove?: () => void | Promise<void>;
};

export function ImageDropzone({
  label,
  description,
  hint,
  accept = 'image/jpeg,image/png,image/webp',
  variant = 'cover',
  storageKey,
  previewUrl,
  disabled = false,
  uploading = false,
  onSelectFile,
  onRemove,
}: ImageDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const savedUrl = resolveEstablishmentMediaPublicUrl(storageKey);
  const displayUrl = previewUrl ?? savedUrl;
  const hasImage = Boolean(displayUrl);

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) {
        return;
      }

      const validationError = validateMediaFile(file);
      if (validationError) {
        setErrorMessage(mediaValidationErrorMessage(validationError));
        return;
      }

      setErrorMessage(null);
      await onSelectFile(file);
    },
    [onSelectFile],
  );

  const openPicker = () => {
    if (!disabled && !uploading) {
      inputRef.current?.click();
    }
  };

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
    if (!disabled && !uploading) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragging(false);

    if (disabled || uploading) {
      return;
    }

    void handleFile(event.dataTransfer.files[0]);
  };

  const isLogo = variant === 'logo';

  return (
    <div className="space-y-2">
      <div className="space-y-0.5">
        <p className="text-sm font-medium text-foreground">{label}</p>
        {description ? (
          <p className="text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        disabled={disabled || uploading}
        onChange={(event) => {
          void handleFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />

      {hasImage ? (
        <div
          className={cn(
            'group relative overflow-hidden rounded-xl border border-border bg-muted/30',
            isLogo ? 'h-28 w-28 shrink-0' : 'aspect-[3/1] w-full',
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={displayUrl ?? undefined}
            alt=""
            className={cn(
              'h-full w-full',
              isLogo ? 'object-cover' : 'object-cover',
            )}
          />

          {uploading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-background/70">
              <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
              <span className="sr-only">Enviando imagem</span>
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-background/75 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-8 gap-1.5 rounded-lg px-3 text-xs font-semibold shadow-sm"
                disabled={disabled || uploading}
                onClick={openPicker}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Substituir
              </Button>
              {onRemove ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-8 gap-1.5 rounded-lg px-3 text-xs font-semibold shadow-sm"
                  aria-label={`Remover ${label.toLowerCase()}`}
                  disabled={disabled || uploading}
                  onClick={() => {
                    void onRemove();
                  }}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Remover
                </Button>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          className={cn(
            'owner-media-dropzone flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isLogo ? 'h-28 max-w-[7rem]' : 'aspect-[3/1] min-h-[8rem]',
            isDragging
              ? 'border-primary bg-primary/5 text-primary'
              : 'border-border bg-muted/20 text-muted-foreground hover:border-primary/60 hover:bg-muted/40',
            (disabled || uploading) && 'pointer-events-none opacity-60',
          )}
          aria-labelledby={inputId}
          disabled={disabled || uploading}
          onClick={openPicker}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              openPicker();
            }
          }}
        >
          {uploading ? (
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
          ) : (
            <ImagePlus className="h-6 w-6 text-primary/70" aria-hidden="true" />
          )}
          <span className="text-sm font-medium text-foreground">
            {uploading ? 'Enviando…' : 'Arraste ou escolha'}
          </span>
          <span className="text-xs text-muted-foreground">
            {hint ?? 'JPEG, PNG ou WebP · até 5 MB'}
          </span>
        </button>
      )}

      {errorMessage ? (
        <p className="text-sm text-destructive" role="alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
