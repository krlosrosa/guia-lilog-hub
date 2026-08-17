'use client';

import { FilterChip } from '~/components/cinema/FilterChip';
import type { CinemaFilterFacets, CinemaFilters, PriceRangeFilter } from '~/lib/cinema-filters';
import { todayIsoInWeek, weekDayOptions } from '~/lib/cinema-filters';

interface CinemaFilterBarProps {
  filters: CinemaFilters;
  facets: CinemaFilterFacets;
  weekStart: string;
  weekEnd: string;
  onChange: (filters: CinemaFilters) => void;
}

const priceOptions: Array<{ value: PriceRangeFilter; label: string }> = [
  { value: 'any', label: 'Qualquer preço' },
  { value: 'under20', label: 'Até R$ 20' },
  { value: '20to35', label: 'R$ 20 – R$ 35' },
  { value: 'over35', label: 'Acima de R$ 35' },
];

export function CinemaFilterBar({
  filters,
  facets,
  weekStart,
  weekEnd,
  onChange,
}: CinemaFilterBarProps) {
  const today = todayIsoInWeek(weekStart, weekEnd);
  const dayOptions = weekDayOptions(weekStart, weekEnd);

  return (
    <div data-component="CinemaFilterBar" className="space-y-3">
      <div
        className="cinema-filter-scroll flex gap-2 overflow-x-auto pb-0.5"
        role="group"
        aria-label="Filtrar por dia"
      >
        {today ? (
          <FilterChip
            label="Hoje"
            active={filters.day === today}
            onClick={() =>
              onChange({
                ...filters,
                day: filters.day === today ? null : today,
              })
            }
          />
        ) : null}
        {dayOptions.map((day) => (
          <FilterChip
            key={day.isoDate}
            label={day.label}
            active={filters.day === day.isoDate}
            onClick={() =>
              onChange({
                ...filters,
                day: filters.day === day.isoDate ? null : day.isoDate,
              })
            }
          />
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {facets.cinemas.length > 1 ? (
          <select
            aria-label="Filtrar por cinema"
            value={filters.cinemaId ?? ''}
            onChange={(event) =>
              onChange({
                ...filters,
                cinemaId: event.target.value || null,
              })
            }
            className="min-h-9 appearance-none rounded-full border border-neutral-200/90 bg-neutral-50/80 bg-[length:12px] bg-[right_12px_center] bg-no-repeat px-3.5 pr-8 text-xs font-semibold text-neutral-700 transition-colors focus:border-neutral-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-neutral-900/5"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' stroke='%2371717a' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`,
            }}
          >
            <option value="">Todos os cinemas</option>
            {facets.cinemas.map((cinema) => (
              <option key={cinema.id} value={cinema.id}>
                {cinema.name}
              </option>
            ))}
          </select>
        ) : null}

        {facets.formats.length > 0 ? (
          <select
            aria-label="Filtrar por formato"
            value={filters.format ?? ''}
            onChange={(event) =>
              onChange({
                ...filters,
                format: event.target.value || null,
              })
            }
            className="min-h-9 appearance-none rounded-full border border-neutral-200/90 bg-neutral-50/80 bg-[length:12px] bg-[right_12px_center] bg-no-repeat px-3.5 pr-8 text-xs font-semibold text-neutral-700 transition-colors focus:border-neutral-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-neutral-900/5"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' stroke='%2371717a' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`,
            }}
          >
            <option value="">Formato</option>
            {facets.formats.map((format) => (
              <option key={format} value={format}>
                {format}
              </option>
            ))}
          </select>
        ) : null}

        {facets.ageRatings.length > 0 ? (
          <select
            aria-label="Filtrar por classificação"
            value={filters.ageRating ?? ''}
            onChange={(event) =>
              onChange({
                ...filters,
                ageRating: event.target.value || null,
              })
            }
            className="min-h-9 appearance-none rounded-full border border-neutral-200/90 bg-neutral-50/80 bg-[length:12px] bg-[right_12px_center] bg-no-repeat px-3.5 pr-8 text-xs font-semibold text-neutral-700 transition-colors focus:border-neutral-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-neutral-900/5"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' stroke='%2371717a' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`,
            }}
          >
            <option value="">Classificação</option>
            {facets.ageRatings.map((rating) => (
              <option key={rating} value={rating}>
                {rating}
              </option>
            ))}
          </select>
        ) : null}

        {facets.hasPriceData ? (
          <select
            aria-label="Filtrar por faixa de preço"
            value={filters.priceRange}
            onChange={(event) =>
              onChange({
                ...filters,
                priceRange: event.target.value as PriceRangeFilter,
              })
            }
            className="min-h-9 appearance-none rounded-full border border-neutral-200/90 bg-neutral-50/80 bg-[length:12px] bg-[right_12px_center] bg-no-repeat px-3.5 pr-8 text-xs font-semibold text-neutral-700 transition-colors focus:border-neutral-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-neutral-900/5"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' stroke='%2371717a' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`,
            }}
          >
            {priceOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : null}
      </div>
    </div>
  );
}
