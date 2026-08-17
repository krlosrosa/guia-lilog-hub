'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { CinemaFilterBar } from '~/components/cinema/CinemaFilterBar';
import { CinemaFilmGrid } from '~/components/cinema/CinemaFilmGrid';
import { CinemaLayoutSwitcher } from '~/components/cinema/CinemaLayoutSwitcher';
import { CinemaSearchInput } from '~/components/cinema/CinemaSearchInput';
import { CinemaWeekNavigator } from '~/components/cinema/CinemaWeekNavigator';
import { EmptyState } from '~/components/ui/EmptyState';
import type { PublicCinemaWeekSnapshot } from '~/lib/cinema';
import {
  applyCinemaFilters,
  DEFAULT_CINEMA_FILTERS,
  deriveFilterFacets,
  flattenSnapshotFilms,
  hasActiveFilters,
  type CinemaFilters,
  type CinemaLayout,
} from '~/lib/cinema-filters';
import { trackAnalyticsEvent } from '~/lib/analytics';

interface CinemaPageClientProps {
  snapshot: PublicCinemaWeekSnapshot;
}

export function CinemaPageClient({ snapshot }: CinemaPageClientProps) {
  const router = useRouter();
  const [layout, setLayout] = useState<CinemaLayout>('grid');
  const [filters, setFilters] = useState<CinemaFilters>(DEFAULT_CINEMA_FILTERS);

  useEffect(() => {
    trackAnalyticsEvent('pwa_cinema_tab_view');
  }, []);

  const allFilms = useMemo(() => flattenSnapshotFilms(snapshot), [snapshot]);
  const facets = useMemo(() => deriveFilterFacets(snapshot), [snapshot]);
  const filteredFilms = useMemo(
    () => applyCinemaFilters(allFilms, filters),
    [allFilms, filters],
  );

  const handleWeekChange = (weekStart: string) => {
    trackAnalyticsEvent('pwa_cinema_week_changed', {
      week_direction: weekStart > snapshot.weekStart ? 'next' : 'prev',
    });
    router.push(`/cinema?weekStart=${encodeURIComponent(weekStart)}`);
  };

  const clearFilters = () => {
    trackAnalyticsEvent('pwa_cinema_clear_filters');
    setFilters(DEFAULT_CINEMA_FILTERS);
  };

  if (snapshot.cinemas.length === 0) {
    const nextNavigableWeek = snapshot.navigableWeeks.find(
      (week) => week > snapshot.weekStart,
    );

    return (
      <div className="px-4 py-6">
        <section className="bg-cinema-mesh rounded-2xl px-4 pb-6 pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-400/90">
            Em cartaz
          </p>
          <h1
            id="cinema-heading"
            className="mt-1 text-2xl font-bold tracking-tight text-white"
          >
            Cinema
          </h1>
          {snapshot.navigableWeeks.length > 0 ? (
            <CinemaWeekNavigator
              weekStart={snapshot.weekStart}
              weekEnd={snapshot.weekEnd}
              navigableWeeks={snapshot.navigableWeeks}
              onWeekChange={handleWeekChange}
            />
          ) : null}
        </section>
        <EmptyState
          title="Sem programação nesta semana"
          description="Ainda não há cinema publicado para esta semana. Volte em breve ou explore o guia."
        />
        <div className="mt-4 flex flex-col items-center gap-3">
          {nextNavigableWeek ? (
            <button
              type="button"
              onClick={() => handleWeekChange(nextNavigableWeek)}
              className="inline-flex min-h-11 items-center rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white"
            >
              Ver semana com programação
            </button>
          ) : null}
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-xl border border-neutral-300 px-4 text-sm font-semibold text-neutral-800"
          >
            Ir para Início
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <section
        className="bg-cinema-mesh px-4 pb-10 pt-1"
        aria-labelledby="cinema-heading"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-400/90">
              Em cartaz
            </p>
            <h2
              id="cinema-heading"
              className="mt-1 text-2xl font-bold tracking-tight text-white"
            >
              Cinema
            </h2>
            <p className="mt-1 text-sm text-neutral-400">
              Programação da semana
            </p>
          </div>
          <div
            aria-hidden
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-400/20 bg-amber-400/10 text-amber-300 backdrop-blur-sm"
          >
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden>
              <path
                d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M8 5V3m4 2V3m4 2V3M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
        {snapshot.navigableWeeks.length > 0 ? (
          <CinemaWeekNavigator
            weekStart={snapshot.weekStart}
            weekEnd={snapshot.weekEnd}
            navigableWeeks={snapshot.navigableWeeks}
            onWeekChange={handleWeekChange}
          />
        ) : null}
      </section>

      <div className="cinema-content-panel space-y-5 px-4 pb-6">
        <CinemaSearchInput
          value={filters.search}
          onChange={(search) => setFilters({ ...filters, search })}
        />
        <CinemaFilterBar
          filters={filters}
          facets={facets}
          weekStart={snapshot.weekStart}
          weekEnd={snapshot.weekEnd}
          onChange={setFilters}
        />

        <div className="flex items-center justify-between gap-3">
          <p
            className="text-xs font-medium text-neutral-500"
            role="status"
            aria-live="polite"
          >
            <span className="font-bold text-neutral-900">{filteredFilms.length}</span>{' '}
            {filteredFilms.length === 1 ? 'filme encontrado' : 'filmes encontrados'}
          </p>
          <CinemaLayoutSwitcher layout={layout} onLayoutChange={setLayout} />
        </div>

        {filteredFilms.length === 0 ? (
          <div className="space-y-4">
            <EmptyState
              title="Nenhum filme com esses filtros"
              description="Tente outra combinação ou limpe os filtros para ver toda a programação."
            />
            {hasActiveFilters(filters) ? (
              <div className="text-center">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex min-h-11 items-center rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-900"
                >
                  Limpar filtros
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <CinemaFilmGrid
            films={filteredFilms}
            layout={layout}
            weekStart={snapshot.weekStart}
          />
        )}
      </div>
    </>
  );
}
