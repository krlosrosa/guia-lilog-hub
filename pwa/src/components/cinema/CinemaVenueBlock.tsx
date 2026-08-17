import Link from 'next/link';

import type { CinemaFilmView } from '~/lib/cinema-filters';
import { cn } from '~/lib/utils';

interface CinemaVenueBlockProps {
  film: CinemaFilmView;
  embedded?: boolean;
}

export function CinemaVenueBlock({ film, embedded = false }: CinemaVenueBlockProps) {
  return (
    <section
      data-component="CinemaVenueBlock"
      className={cn(
        'flex items-center gap-3',
        embedded
          ? 'border-t border-neutral-100 px-4 py-3.5'
          : 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-neutral-200/70',
      )}
    >
      <div
        aria-hidden
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-amber-50 text-amber-700 ring-1 ring-amber-200/50"
      >
        <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5" aria-hidden>
          <path
            d="M10 17s-5.5-4.35-5.5-8.25a5.5 5.5 0 1 1 11 0C15.5 12.65 10 17 10 17Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="10" cy="8.75" r="1.75" fill="currentColor" />
        </svg>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
          Onde assistir
        </p>
        <h2 className="mt-0.5 truncate text-sm font-bold text-neutral-900">
          {film.cinemaName}
        </h2>
        {film.cinemaAddressLine ? (
          <p className="mt-0.5 line-clamp-1 text-xs text-neutral-500">
            {film.cinemaAddressLine}
          </p>
        ) : null}
      </div>
      {film.establishmentSlug ? (
        <Link
          href="/"
          className="shrink-0 rounded-xl bg-neutral-100 px-3 py-2 text-xs font-bold text-neutral-900 transition-colors hover:bg-neutral-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
        >
          Guia
        </Link>
      ) : null}
    </section>
  );
}
