'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Loader2 } from 'lucide-react';
import { useEffect } from 'react';

import { getPostImageGenerationStatus } from '~/actions/marketing-campaigns.actions';
import { Button } from '~/components/ui/button';
import {
  resolveAspectRatioClass,
} from '~/features/marketing-campaigns/marketing-campaigns.helpers';
import type { PostImageDto } from '~/features/marketing-campaigns/marketing-campaigns.types';
import { PostAiErrorState } from '~/components/features/marketing-campaigns/post-ai-error-state';

type GeneratedImageGalleryProps = {
  postId: string;
  initialStatus: 'PENDING' | 'READY' | 'FAILED';
  initialImages: PostImageDto[];
  paletteColors?: string[];
  onRetry?: () => void;
  isRetrying?: boolean;
};

export function GeneratedImageGallery({
  postId,
  initialStatus,
  initialImages,
  paletteColors = [],
  onRetry,
  isRetrying = false,
}: GeneratedImageGalleryProps) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['marketing-image-status', postId],
    queryFn: () => getPostImageGenerationStatus(postId),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval: (current) =>
      current.state.data?.imageStatus === 'PENDING' ? 2500 : false,
  });

  useEffect(() => {
    void query.refetch();
  }, [initialStatus, postId]);

  useEffect(() => {
    if (isRetrying) {
      queryClient.setQueryData(['marketing-image-status', postId], {
        imageStatus: 'PENDING',
        images: [],
      });
    }
  }, [isRetrying, postId, queryClient]);

  const status = query.data?.imageStatus ?? initialStatus;
  const images = query.data?.images ?? initialImages;

  if (status === 'FAILED') {
    return (
      <PostAiErrorState
        onRetry={onRetry}
        isRetrying={isRetrying}
      />
    );
  }

  if (status === 'PENDING') {
    return (
      <div
        className="grid gap-4 sm:grid-cols-2"
        data-component="GeneratedImageGallery"
        data-testid="generated-image-gallery-loading"
        aria-busy="true"
        aria-live="polite"
      >
        {[0, 1].map((index) => (
          <div
            key={`placeholder-${index}`}
            className="flex aspect-square flex-col items-center justify-center rounded-xl border border-border bg-muted"
            aria-label="Gerando imagem"
          >
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground motion-reduce:animate-none" />
            <p className="mt-3 text-sm text-muted-foreground">Gerando imagem…</p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <section
      className="space-y-4"
      data-component="GeneratedImageGallery"
      data-testid="generated-image-gallery"
    >
      {paletteColors.length ? (
        <div className="flex flex-wrap gap-2" aria-label="Paleta aplicada">
          {paletteColors.map((color) => (
            <span
              key={color}
              className="h-6 w-6 rounded-full border border-border"
              style={{ backgroundColor: color }}
              title={color}
            />
          ))}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {images.map((image) => (
          <figure
            key={`${image.variationIndex}-${image.aspectRatio}`}
            className="overflow-hidden rounded-xl border border-border bg-card"
          >
            <div className={resolveAspectRatioClass(image.aspectRatio)}>
              {image.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image.url}
                  alt={`Imagem gerada ${image.variationIndex + 1}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-muted text-sm text-muted-foreground">
                  Imagem indisponível
                </div>
              )}
            </div>
            <figcaption className="flex items-center justify-between gap-2 p-3">
              <span className="text-xs text-muted-foreground">
                Variação {image.variationIndex + 1} · {image.aspectRatio}
              </span>
              {image.url ? (
                <Button asChild variant="outline" size="sm" className="min-h-[44px]">
                  <a href={image.url} download target="_blank" rel="noreferrer">
                    <Download aria-hidden="true" />
                    Baixar
                  </a>
                </Button>
              ) : null}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
