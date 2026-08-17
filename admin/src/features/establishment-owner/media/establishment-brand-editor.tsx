'use client';

import { Camera, ImageIcon, Loader2, Store, Trash2, Upload } from 'lucide-react';
import { useCallback, useId, useRef, useState } from 'react';

import { Button } from '~/components/ui/button';
import { resolveEstablishmentMediaPublicUrl } from '~/features/establishment-owner/media/establishment-media.helpers';
import {
  mediaValidationErrorMessage,
  validateMediaFile,
} from '~/features/establishment-owner/media/image-upload.validation';
import { cn } from '~/lib/utils';

type BrandSlot = 'cover' | 'logo';

type EstablishmentBrandEditorProps = {
  establishmentName: string;
  coverStorageKey?: string | null;
  logoStorageKey?: string | null;
  coverPreviewUrl?: string | null;
  logoPreviewUrl?: string | null;
  coverUploading?: boolean;
  logoUploading?: boolean;
  disabled?: boolean;
  onSelectCover: (file: File) => void | Promise<void>;
  onSelectLogo: (file: File) => void | Promise<void>;
  onRemoveCover?: () => void | Promise<void>;
  onRemoveLogo?: () => void | Promise<void>;
};

export function EstablishmentBrandEditor({
  establishmentName,
  coverStorageKey,
  logoStorageKey,
  coverPreviewUrl,
  logoPreviewUrl,
  coverUploading = false,
  logoUploading = false,
  disabled = false,
  onSelectCover,
  onSelectLogo,
  onRemoveCover,
  onRemoveLogo,
}: EstablishmentBrandEditorProps) {
  const coverInputId = useId();
  const logoInputId = useId();
  const coverInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [draggingSlot, setDraggingSlot] = useState<BrandSlot | null>(null);

  const coverUrl =
    coverPreviewUrl ?? resolveEstablishmentMediaPublicUrl(coverStorageKey);
  const logoUrl =
    logoPreviewUrl ?? resolveEstablishmentMediaPublicUrl(logoStorageKey);
  const hasCover = Boolean(coverUrl);
  const hasLogo = Boolean(logoUrl);

  const handleFile = useCallback(
    async (slot: BrandSlot, file: File | undefined) => {
      if (!file) {
        return;
      }

      const validationError = validateMediaFile(file);
      if (validationError) {
        const message = mediaValidationErrorMessage(validationError);
        if (slot === 'cover') {
          setCoverError(message);
        } else {
          setLogoError(message);
        }
        return;
      }

      if (slot === 'cover') {
        setCoverError(null);
        await onSelectCover(file);
      } else {
        setLogoError(null);
        await onSelectLogo(file);
      }
    },
    [onSelectCover, onSelectLogo],
  );

  const openPicker = (slot: BrandSlot) => {
    if (disabled || (slot === 'cover' ? coverUploading : logoUploading)) {
      return;
    }

    if (slot === 'cover') {
      coverInputRef.current?.click();
    } else {
      logoInputRef.current?.click();
    }
  };

  const bindDragHandlers = (slot: BrandSlot) => ({
    onDragOver: (event: React.DragEvent) => {
      event.preventDefault();
      if (!disabled && !(slot === 'cover' ? coverUploading : logoUploading)) {
        setDraggingSlot(slot);
      }
    },
    onDragLeave: (event: React.DragEvent) => {
      event.preventDefault();
      setDraggingSlot(null);
    },
    onDrop: (event: React.DragEvent) => {
      event.preventDefault();
      setDraggingSlot(null);
      if (disabled || (slot === 'cover' ? coverUploading : logoUploading)) {
        return;
      }
      void handleFile(slot, event.dataTransfer.files[0]);
    },
  });

  return (
    <div className="owner-brand-editor space-y-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Prévia no guia
      </p>

      <div className="owner-brand-preview overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div
          className={cn(
            'group/cover relative aspect-[21/9] min-h-[9rem] w-full overflow-hidden bg-muted/40',
            draggingSlot === 'cover' && 'ring-2 ring-inset ring-primary',
          )}
          {...bindDragHandlers('cover')}
        >
          {hasCover ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverUrl ?? undefined}
                alt=""
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-neutral-950/80 via-neutral-950/20 to-neutral-950/5"
              />
            </>
          ) : (
            <button
              type="button"
              className={cn(
                'flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center transition-colors',
                draggingSlot === 'cover'
                  ? 'bg-primary/10 text-primary'
                  : 'bg-gradient-to-br from-primary/8 via-muted/30 to-muted/50 text-muted-foreground hover:from-primary/12',
                (disabled || coverUploading) && 'pointer-events-none opacity-70',
              )}
              disabled={disabled || coverUploading}
              onClick={() => openPicker('cover')}
            >
              {coverUploading ? (
                <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden="true" />
              ) : (
                <ImageIcon className="h-7 w-7 text-primary/60" aria-hidden="true" />
              )}
              <span className="text-sm font-medium text-foreground">
                {coverUploading ? 'Enviando capa…' : 'Adicionar foto de capa'}
              </span>
              <span className="text-xs text-muted-foreground">
                Arraste uma imagem ou clique aqui · 1200×400 px
              </span>
            </button>
          )}

          {hasCover ? (
            <div className="absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 p-3 opacity-100 transition-opacity sm:opacity-0 sm:group-hover/cover:opacity-100 sm:group-focus-within/cover:opacity-100">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="h-8 gap-1.5 rounded-lg bg-background/95 px-3 text-xs font-semibold shadow-md backdrop-blur-sm"
                disabled={disabled || coverUploading}
                onClick={() => openPicker('cover')}
              >
                {coverUploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {coverUploading ? 'Enviando…' : 'Alterar capa'}
              </Button>
              {onRemoveCover ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-8 gap-1.5 rounded-lg bg-background/95 px-3 text-xs font-semibold shadow-md backdrop-blur-sm"
                  disabled={disabled || coverUploading}
                  onClick={() => {
                    void onRemoveCover();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remover
                </Button>
              ) : null}
            </div>
          ) : null}

          {coverUploading && hasCover ? (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/60 backdrop-blur-[1px]">
              <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden="true" />
            </div>
          ) : null}
        </div>

        <div className="relative px-4 pb-5 pt-0 sm:px-5 sm:pb-6">
          <div className="-mt-10 flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end">
            <div
              className={cn(
                'group/logo relative shrink-0',
                draggingSlot === 'logo' && 'rounded-2xl ring-2 ring-primary ring-offset-2 ring-offset-card',
              )}
              {...bindDragHandlers('logo')}
            >
              {hasLogo ? (
                <div className="relative h-20 w-20 overflow-hidden rounded-2xl border-4 border-card bg-card shadow-lg sm:h-24 sm:w-24">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={logoUrl ?? undefined}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                  {logoUploading ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
                    </div>
                  ) : null}
                </div>
              ) : (
                <button
                  type="button"
                  className={cn(
                    'flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-border bg-muted/30 text-center shadow-lg transition-colors sm:h-24 sm:w-24',
                    draggingSlot === 'logo'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'hover:border-primary/50 hover:bg-muted/50',
                    (disabled || logoUploading) && 'pointer-events-none opacity-70',
                  )}
                  disabled={disabled || logoUploading}
                  onClick={() => openPicker('logo')}
                >
                  {logoUploading ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Store className="h-5 w-5 text-primary/60" aria-hidden="true" />
                  )}
                  <span className="text-[10px] font-semibold leading-tight text-foreground">
                    Logo
                  </span>
                </button>
              )}

              {hasLogo ? (
                <div className="absolute -bottom-1 -right-1 flex gap-1 opacity-100 sm:opacity-0 sm:group-hover/logo:opacity-100 sm:group-focus-within/logo:opacity-100">
                  <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    className="h-7 w-7 rounded-full bg-background shadow-md"
                    aria-label="Alterar logo"
                    disabled={disabled || logoUploading}
                    onClick={() => openPicker('logo')}
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  {onRemoveLogo ? (
                    <Button
                      type="button"
                      size="icon"
                      variant="secondary"
                      className="h-7 w-7 rounded-full bg-background shadow-md"
                      aria-label="Remover logo"
                      disabled={disabled || logoUploading}
                      onClick={() => {
                        void onRemoveLogo();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="min-w-0 flex-1 space-y-1 pb-0.5 sm:pb-1">
              <h3 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                {establishmentName}
              </h3>
              <p className="text-sm text-muted-foreground">
                {hasCover && hasLogo
                  ? 'Capa e logo configurados — é assim que clientes veem seu negócio.'
                  : hasCover
                    ? 'Adicione um logo para destacar sua marca nos resultados de busca.'
                    : hasLogo
                      ? 'Complete com uma foto de capa para uma página mais atraente.'
                      : 'Comece pela capa e depois adicione o logo da sua marca.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border/80 bg-muted/20 px-4 py-3">
          <p className="text-xs font-semibold text-foreground">Foto de capa</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Panorâmica do ambiente ou fachada. Aparece no topo da página pública.
          </p>
        </div>
        <div className="rounded-xl border border-border/80 bg-muted/20 px-4 py-3">
          <p className="text-xs font-semibold text-foreground">Logo</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Quadrado, preferencialmente PNG com fundo transparente · até 5 MB.
          </p>
        </div>
      </div>

      <input
        ref={coverInputRef}
        id={coverInputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={disabled || coverUploading}
        onChange={(event) => {
          void handleFile('cover', event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <input
        ref={logoInputRef}
        id={logoInputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={disabled || logoUploading}
        onChange={(event) => {
          void handleFile('logo', event.target.files?.[0]);
          event.target.value = '';
        }}
      />

      {coverError ? (
        <p className="text-sm text-destructive" role="alert">
          Capa: {coverError}
        </p>
      ) : null}
      {logoError ? (
        <p className="text-sm text-destructive" role="alert">
          Logo: {logoError}
        </p>
      ) : null}
    </div>
  );
}
