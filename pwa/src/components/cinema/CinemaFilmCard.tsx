import Link from 'next/link';

import { AgeRatingBadge } from '~/components/cinema/AgeRatingBadge';
import { buildCinemaFilmHref, type CinemaFilmView } from '~/lib/cinema-filters';

interface CinemaFilmCardProps {
  film: CinemaFilmView;
  weekStart: string;
}

export function CinemaFilmCard({ film, weekStart }: CinemaFilmCardProps) {
  const summary = [
    film.sessionTimes.slice(0, 3).join(' · '),
    film.formats.slice(0, 2).join('/'),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Link
      href={buildCinemaFilmHref(film.filmId, weekStart)}
      data-component="CinemaFilmCard"
      className="group block overflow-hidden rounded-2xl bg-neutral-900 shadow-sm ring-1 ring-black/5 transition-all motion-safe:duration-[var(--duration-base)] hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 focus-visible:ring-offset-2"
    >
      <div className="relative aspect-[2/3] overflow-hidden">
        {film.posterUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={film.posterUrl}
            alt={`Pôster de ${film.title}`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform motion-safe:duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            aria-label={`Sem pôster para ${film.title}`}
            className="flex h-full items-center justify-center bg-gradient-to-br from-neutral-800 to-neutral-950 px-3 text-center text-xs text-neutral-300"
          >
            {film.title}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-90" />
        <div className="absolute inset-x-0 bottom-0 p-3">
          <AgeRatingBadge rating={film.ageRating} className="mb-2 shadow-sm" />
          <p className="line-clamp-2 text-[13px] font-bold leading-snug tracking-tight text-white">
            {film.title}
          </p>
          {summary ? (
            <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-neutral-200/90">
              {summary}
            </p>
          ) : null}
          <p className="mt-2 inline-flex max-w-full truncate rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-neutral-200 backdrop-blur-sm">
            {film.cinemaName}
          </p>
        </div>
      </div>
    </Link>
  );
}
