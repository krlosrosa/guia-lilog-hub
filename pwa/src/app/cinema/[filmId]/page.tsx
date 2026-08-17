import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

import { CinemaFilmHero } from '~/components/cinema/CinemaFilmHero';
import { CinemaFilmSynopsis } from '~/components/cinema/CinemaFilmSynopsis';
import { CinemaSessionPicker } from '~/components/cinema/CinemaSessionPicker';
import { CinemaVenueBlock } from '~/components/cinema/CinemaVenueBlock';
import { PwaShell } from '~/components/layout/PwaShell';
import { CityNotFoundCard } from '~/components/ui/CityNotFoundCard';
import {
  BackendFetchError,
  findCityByHostname,
} from '~/lib/establishments';
import { getPublicCinemaWeek } from '~/lib/cinema';
import {
  buildCinemaFilmHref,
  findFilmInSnapshot,
  formatDuration,
} from '~/lib/cinema-filters';

interface CinemaFilmPageProps {
  params: Promise<{ filmId: string }>;
  searchParams: Promise<{ weekStart?: string }>;
}

type CinemaFilmPageData =
  | { kind: 'city-not-found'; hostname: string }
  | { kind: 'backend-unavailable'; hostname: string }
  | { kind: 'redirect'; weekStart: string }
  | {
      kind: 'ready';
      hostname: string;
      cityName: string;
      weekStart: string;
      film: NonNullable<ReturnType<typeof findFilmInSnapshot>>;
    };

async function resolveFilmSnapshot(input: {
  citySlug: string;
  filmId: string;
  weekStart?: string;
}): Promise<
  | { found: true; weekStart: string; film: NonNullable<ReturnType<typeof findFilmInSnapshot>> }
  | { found: false; redirectWeekStart?: string; unavailable?: boolean }
> {
  const snapshot = await getPublicCinemaWeek({
    citySlug: input.citySlug,
    weekStart: input.weekStart,
  });

  if (!snapshot) {
    return { found: false, unavailable: true };
  }

  const film = findFilmInSnapshot(snapshot, input.filmId);
  if (film) {
    return {
      found: true,
      weekStart: input.weekStart ?? snapshot.weekStart,
      film,
    };
  }

  if (input.weekStart) {
    return { found: false };
  }

  for (const navigableWeek of snapshot.navigableWeeks) {
    if (navigableWeek === snapshot.weekStart) {
      continue;
    }

    const weekSnapshot = await getPublicCinemaWeek({
      citySlug: input.citySlug,
      weekStart: navigableWeek,
    });

    if (!weekSnapshot) {
      continue;
    }

    const navigableFilm = findFilmInSnapshot(weekSnapshot, input.filmId);
    if (navigableFilm) {
      return { found: false, redirectWeekStart: navigableWeek };
    }
  }

  return { found: false };
}

async function loadCinemaFilmPageData(
  hostname: string,
  filmId: string,
  weekStart?: string,
): Promise<CinemaFilmPageData> {
  try {
    const cityResult = await findCityByHostname(hostname);

    if (!cityResult.found) {
      return { kind: 'city-not-found', hostname };
    }

    const resolved = await resolveFilmSnapshot({
      citySlug: cityResult.city.slug,
      filmId,
      weekStart,
    });

    if (!resolved.found && resolved.unavailable) {
      return { kind: 'backend-unavailable', hostname };
    }

    if (!resolved.found && resolved.redirectWeekStart) {
      return { kind: 'redirect', weekStart: resolved.redirectWeekStart };
    }

    if (!resolved.found) {
      notFound();
    }

    return {
      kind: 'ready',
      hostname,
      cityName: cityResult.city.name,
      weekStart: resolved.weekStart,
      film: resolved.film,
    };
  } catch (error) {
    if (error instanceof BackendFetchError) {
      return { kind: 'backend-unavailable', hostname };
    }

    throw error;
  }
}

export default async function CinemaFilmPage({
  params,
  searchParams,
}: CinemaFilmPageProps) {
  const { filmId } = await params;
  const { weekStart } = await searchParams;
  const headerList = await headers();
  const host =
    headerList.get('x-forwarded-host') ??
    headerList.get('host') ??
    'localhost';
  const hostname = host.split(':')[0]?.toLowerCase() ?? 'localhost';
  const data = await loadCinemaFilmPageData(hostname, filmId, weekStart);

  if (data.kind === 'redirect') {
    redirect(buildCinemaFilmHref(filmId, data.weekStart));
  }

  if (data.kind === 'city-not-found' || data.kind === 'backend-unavailable') {
    return (
      <PwaShell cityName="Guia Comercial" hostname={data.hostname} activeTab="cinema">
        <CityNotFoundCard hostname={data.hostname} />
      </PwaShell>
    );
  }

  const durationLabel = formatDuration(data.film.durationMinutes);

  return (
    <PwaShell
      cityName={data.cityName}
      hostname={data.hostname}
      activeTab="cinema"
      mainClassName="p-0 pb-4"
      headerClassName="hidden"
    >
      <CinemaFilmHero
        film={data.film}
        backHref={`/cinema?weekStart=${encodeURIComponent(data.weekStart)}`}
        durationLabel={durationLabel}
      />
      <div className="cinema-detail-panel">
        <article className="overflow-hidden rounded-2xl bg-white shadow-[0_4px_24px_-6px_rgb(0_0_0_/_0.08)] ring-1 ring-neutral-200/60">
          {data.film.synopsis ? (
            <CinemaFilmSynopsis synopsis={data.film.synopsis} embedded />
          ) : null}

          <CinemaSessionPicker
            sessions={data.film.sessions}
            ticketUrl={data.film.ticketUrl}
            cinemaName={data.film.cinemaName}
            embedded
          />
          <CinemaVenueBlock film={data.film} embedded />
        </article>
      </div>
    </PwaShell>
  );
}
