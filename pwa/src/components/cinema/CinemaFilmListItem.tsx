import Link from 'next/link';

import { AgeRatingBadge } from '~/components/cinema/AgeRatingBadge';
import { buildCinemaFilmHref, type CinemaFilmView } from '~/lib/cinema-filters';

interface CinemaFilmListItemProps {
  film: CinemaFilmView;
  weekStart: string;
}

export function CinemaFilmListItem({ film, weekStart }: CinemaFilmListItemProps) {
  const summary = [
    film.sessionTimes.slice(0, 4).join(' · '),
    film.formats.slice(0, 2).join('/'),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Link
      href={buildCinemaFilmHref(film.filmId, weekStart)}
      data-component="CinemaFilmListItem"
      className="group flex gap-3.5 rounded-2xl border border-neutral-200/80 bg-white p-3 shadow-sm transition-all motion-safe:duration-[var(--duration-base)] hover:border-neutral-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 focus-visible:ring-offset-2"
    >
      <div className="relative h-[5.5rem] w-[3.75rem] shrink-0 overflow-hidden rounded-xl bg-neutral-900 shadow-inner ring-1 ring-black/5">
        {film.posterUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={film.posterUrl}
            alt={`Pôster de ${film.title}`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform motion-safe:duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center px-1 text-center text-[10px] text-neutral-300">
            {film.title}
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1 py-0.5">
        <div className="flex items-start gap-2">
          <p className="line-clamp-2 flex-1 text-sm font-bold tracking-tight text-neutral-900">
            {film.title}
          </p>
          <AgeRatingBadge rating={film.ageRating} />
        </div>
        {summary ? (
          <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">{summary}</p>
        ) : null}
        <p className="mt-2 inline-flex max-w-full truncate rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500">
          {film.cinemaName}
        </p>
      </div>
    </Link>
  );
}
