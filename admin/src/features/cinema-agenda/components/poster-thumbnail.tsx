'use client';

import { Film } from 'lucide-react';

import { cn } from '~/lib/utils';

type PosterThumbnailProps = {
  title: string;
  posterUrl: string | null;
  className?: string;
};

export function PosterThumbnail({
  title,
  posterUrl,
  className,
}: PosterThumbnailProps) {
  if (posterUrl) {
    return (
      <div
        data-component="PosterThumbnail"
        className={cn(
          'overflow-hidden rounded-lg bg-muted',
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={posterUrl}
          alt={`Pôster de ${title}`}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      data-component="PosterThumbnail"
      role="img"
      aria-label={`Pôster de ${title} indisponível`}
      className={cn(
        'flex items-center justify-center rounded-lg bg-gradient-to-br from-zinc-700 to-zinc-900 text-white',
        className,
      )}
    >
      <div className="flex flex-col items-center gap-2 px-2 text-center">
        <Film className="h-6 w-6 opacity-80" aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight">{title}</span>
      </div>
    </div>
  );
}
