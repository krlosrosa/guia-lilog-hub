'use client';

import { useState } from 'react';

import { cn } from '~/lib/utils';

interface CinemaFilmSynopsisProps {
  synopsis: string;
  embedded?: boolean;
}

export function CinemaFilmSynopsis({
  synopsis,
  embedded = false,
}: CinemaFilmSynopsisProps) {
  const [expanded, setExpanded] = useState(false);
  const isLong = synopsis.length > 160;

  return (
    <section
      aria-label="Sinopse"
      className={cn(
        embedded
          ? 'border-b border-neutral-100 px-5 py-5'
          : 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-neutral-200/70',
      )}
    >
      <div className="relative">
        <p
          className={cn(
            'text-[14px] leading-[1.75] text-neutral-600',
            !expanded && isLong && 'line-clamp-3',
          )}
        >
          {synopsis}
        </p>
        {!expanded && isLong ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-white to-transparent"
          />
        ) : null}
      </div>
      {isLong ? (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-neutral-900 transition-colors hover:text-neutral-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
        >
          {expanded ? 'Ver menos' : 'Continuar lendo'}
          <svg
            aria-hidden
            viewBox="0 0 12 12"
            fill="none"
            className={cn(
              'h-3 w-3 transition-transform motion-safe:duration-[var(--duration-fast)]',
              expanded && 'rotate-180',
            )}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 4.5 6 7.5 9 4.5" />
          </svg>
        </button>
      ) : null}
    </section>
  );
}
