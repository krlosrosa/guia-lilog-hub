'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { listCinemasWeekOverview } from '~/actions/cinema-agenda/cinema-agenda.actions';
import { Button } from '~/components/ui/button';
import { CinemaAgendaShell } from '~/features/cinema-agenda/components/cinema-agenda-shell';
import { CinemaListTable } from '~/features/cinema-agenda/components/cinema-list-table';
import { CollectionQuotaBadge } from '~/features/cinema-agenda/components/collection-quota-badge';
import type { CinemaAgendaListPageData } from '~/features/cinema-agenda/cinema-agenda.types';
import { WEEK_SEARCH_PARAM } from '~/features/cinema-agenda/cinema-agenda.types';
import { buildCinemaAgendaQueryString } from '~/features/cinema-agenda/load-cinema-agenda-context';
import { parseWeekStartFromSearchParam } from '~/features/cinema-agenda/cinema-week.util';

type FranchiseeCinemaAgendaViewProps = CinemaAgendaListPageData;

export function FranchiseeCinemaAgendaView({
  cityId: initialCityId,
  cityLabel,
  invalidCityFallback,
  cities,
  weekStart: initialWeekStart,
  cinemas: initialCinemas,
  quotaUsed: initialQuotaUsed,
  quotaLimit: initialQuotaLimit,
}: FranchiseeCinemaAgendaViewProps) {
  const searchParams = useSearchParams();
  const weekFromQuery = parseWeekStartFromSearchParam(
    searchParams.get(WEEK_SEARCH_PARAM) ?? undefined,
  );

  const { data, isFetching } = useQuery({
    queryKey: ['cinema-agenda-list', initialCityId, weekFromQuery],
    queryFn: () =>
      listCinemasWeekOverview({
        cityId: initialCityId,
        weekStart: weekFromQuery,
      }),
    initialData: {
      cinemas: initialCinemas,
      quotaUsed: initialQuotaUsed,
      quotaLimit: initialQuotaLimit,
    },
    placeholderData: keepPreviousData,
  });

  const registrationHref = `/agenda-cinema/novo?${buildCinemaAgendaQueryString(initialCityId, weekFromQuery)}`;

  return (
    <CinemaAgendaShell
      cities={cities}
      activeCityId={initialCityId}
      invalidCityFallback={invalidCityFallback}
      weekStart={weekFromQuery}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Escopo: <strong className="font-medium text-foreground">{cityLabel}</strong>
          </p>
          <Button asChild className="min-h-[44px] shrink-0">
            <Link href={registrationHref}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novo cinema
            </Link>
          </Button>
        </div>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-end">
          <CollectionQuotaBadge
            used={data.quotaUsed}
            limit={data.quotaLimit}
          />
        </div>

        {isFetching ? (
          <p className="sr-only" aria-live="polite">
            Atualizando lista de cinemas…
          </p>
        ) : null}

        <CinemaListTable
          cinemas={data.cinemas}
          cityId={initialCityId}
          weekStart={weekFromQuery}
        />
      </div>
    </CinemaAgendaShell>
  );
}
