'use client';

import type { ReactNode } from 'react';

import { AdminBreadcrumb } from '~/components/layouts/admin-breadcrumb';
import type { FranchiseeCityDto } from '~/features/franchisees/franchisee.types';
import { CityScopeSelector } from '~/features/taxonomy-city/components/city-scope-selector';
import { WeekNavigator } from '~/features/cinema-agenda/components/week-navigator';
import { buildCinemaAgendaQueryString } from '~/features/cinema-agenda/load-cinema-agenda-context';

type CinemaAgendaShellProps = {
  children: ReactNode;
  cities: FranchiseeCityDto[];
  activeCityId: string;
  invalidCityFallback?: boolean;
  weekStart?: string;
  breadcrumbCurrent?: string;
};

export function CinemaAgendaShell({
  children,
  cities,
  activeCityId,
  invalidCityFallback = false,
  weekStart,
  breadcrumbCurrent = 'Agenda de Cinema',
}: CinemaAgendaShellProps) {
  const listHref = `/agenda-cinema?${buildCinemaAgendaQueryString(activeCityId, weekStart)}`;
  const breadcrumbItems =
    breadcrumbCurrent === 'Agenda de Cinema'
      ? [{ label: 'Agenda de Cinema' }]
      : [
          { label: 'Agenda de Cinema', href: listHref },
          { label: breadcrumbCurrent },
        ];

  return (
    <div className="space-y-6" data-testid="cinema-agenda-shell">
      <AdminBreadcrumb items={breadcrumbItems} />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {breadcrumbCurrent}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monte a programação semanal dos cinemas da sua cidade com coleta
            assistida por IA.
          </p>
        </div>
        <CityScopeSelector
          cities={cities}
          activeCityId={activeCityId}
          invalidCityFallback={invalidCityFallback}
        />
      </div>

      {weekStart ? (
        <WeekNavigator weekStart={weekStart} cityId={activeCityId} />
      ) : null}

      {children}
    </div>
  );
}
