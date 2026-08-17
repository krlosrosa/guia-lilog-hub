import Link from 'next/link';

import { AgeRatingBadge } from '~/components/cinema/AgeRatingBadge';
import type { CinemaFilmView } from '~/lib/cinema-filters';

interface CinemaFilmHeroProps {
  film: CinemaFilmView;
  backHref: string;
  durationLabel?: string | null;
}

export function CinemaFilmHero({
  film,
  backHref,
  durationLabel,
}: CinemaFilmHeroProps) {
  return (
    <section
      data-component="CinemaFilmHero"
      className="relative bg-neutral-950"
      aria-label={`Detalhes de ${film.title}`}
    >
      <div className="relative aspect-[3/4] max-h-[min(54vh,24rem)] w-full overflow-hidden">
        {film.posterUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={film.posterUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-105 object-cover object-top blur-[3px] brightness-[0.55]"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={film.posterUrl}
              alt={`Pôster de ${film.title}`}
              className="relative z-[1] mx-auto h-full w-auto max-w-full object-contain object-bottom drop-shadow-[0_20px_40px_rgb(0_0_0_/_0.5)]"
            />
          </>
        ) : (
          <div className="flex h-full items-center justify-center bg-neutral-900 px-6 text-center text-sm text-neutral-400">
            Sem pôster disponível
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-neutral-950 via-neutral-950/60 to-neutral-950/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-24 bg-gradient-to-b from-neutral-950/85 to-transparent"
        />

        <Link
          href={backHref}
          aria-label="← Voltar para Cinema"
          className="absolute left-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-black/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <svg
            aria-hidden
            viewBox="0 0 20 20"
            fill="none"
            className="h-4 w-4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12.5 15 7.5 10l5-5" />
          </svg>
        </Link>

        <div className="absolute inset-x-0 bottom-0 z-[3] px-4 pb-10 pt-16">
          <div className="flex flex-wrap items-center gap-1.5">
            <AgeRatingBadge
              rating={film.ageRating}
              className="rounded-md px-2 py-0.5 text-xs shadow-sm"
            />
            {durationLabel ? (
              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/90 backdrop-blur-sm">
                {durationLabel}
              </span>
            ) : null}
            {film.formats.slice(0, 2).map((format) => (
              <span
                key={format}
                className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/70 backdrop-blur-sm"
              >
                {format}
              </span>
            ))}
          </div>
          <h1 className="mt-3 text-2xl font-bold leading-[1.12] tracking-tight text-white drop-shadow-sm">
            {film.title}
          </h1>
          <p className="mt-2 text-sm font-medium text-white/55">{film.cinemaName}</p>
        </div>
      </div>
    </section>
  );
}
