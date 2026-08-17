import { CinemaFilmCard } from '~/components/cinema/CinemaFilmCard';
import { CinemaFilmListItem } from '~/components/cinema/CinemaFilmListItem';
import type { CinemaFilmView, CinemaLayout } from '~/lib/cinema-filters';

interface CinemaFilmGridProps {
  films: CinemaFilmView[];
  layout: CinemaLayout;
  weekStart: string;
}

export function CinemaFilmGrid({ films, layout, weekStart }: CinemaFilmGridProps) {
  if (layout === 'list') {
    return (
      <div
        data-component="CinemaFilmGrid"
        className="flex flex-col gap-3.5"
        role="list"
      >
        {films.map((film) => (
          <div key={film.filmId} role="listitem">
            <CinemaFilmListItem film={film} weekStart={weekStart} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      data-component="CinemaFilmGrid"
      className="grid grid-cols-2 gap-3.5 sm:gap-4"
      role="list"
    >
      {films.map((film) => (
        <div key={film.filmId} role="listitem">
          <CinemaFilmCard film={film} weekStart={weekStart} />
        </div>
      ))}
    </div>
  );
}
