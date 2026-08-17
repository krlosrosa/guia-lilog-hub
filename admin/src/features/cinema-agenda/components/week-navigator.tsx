'use client';

import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useId, useTransition, type ChangeEvent } from 'react';

import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  REPLACE_SEARCH_PARAM,
  RUN_SEARCH_PARAM,
  WEEK_SEARCH_PARAM,
} from '~/features/cinema-agenda/cinema-agenda.types';
import {
  addWeeksToWeekStart,
  formatWeekRangeLabel,
  getCurrentMondayWeekStart,
  isCurrentWeek,
  weekStartFromIsoDate,
} from '~/features/cinema-agenda/cinema-week.util';
import { CITY_SEARCH_PARAM } from '~/features/taxonomy-city/taxonomy-city.types';

type WeekNavigatorProps = {
  weekStart: string;
  cityId: string;
};

export function WeekNavigator({ weekStart, cityId }: WeekNavigatorProps) {
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const dateInputId = useId();

  const pushWeek = useCallback(
    (nextWeekStart: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(CITY_SEARCH_PARAM, cityId);
      params.set(WEEK_SEARCH_PARAM, nextWeekStart);
      params.delete(RUN_SEARCH_PARAM);
      params.delete(REPLACE_SEARCH_PARAM);
      startTransition(() => {
        router.push(`${pathname}?${params.toString()}`);
      });
    },
    [cityId, pathname, router, searchParams],
  );

  const handleDateChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextWeekStart = weekStartFromIsoDate(event.target.value);
    if (!nextWeekStart || nextWeekStart === weekStart) {
      return;
    }

    pushWeek(nextWeekStart);
  };

  return (
    <div
      className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
      data-testid="week-navigator"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="min-h-[44px] min-w-[44px]"
          aria-label="Semana anterior"
          disabled={pending}
          onClick={() => pushWeek(addWeeksToWeekStart(weekStart, -1))}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </Button>

        <div className="min-w-[180px] px-2 text-center">
          <p className="text-sm font-semibold">{formatWeekRangeLabel(weekStart)}</p>
          <p className="text-xs text-muted-foreground">Segunda a domingo</p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon"
          className="min-h-[44px] min-w-[44px]"
          aria-label="Próxima semana"
          disabled={pending}
          onClick={() => pushWeek(addWeeksToWeekStart(weekStart, 1))}
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </Button>

        <Button
          type="button"
          variant="outline"
          className="min-h-[44px] text-xs"
          disabled={pending || isCurrentWeek(weekStart)}
          onClick={() => pushWeek(getCurrentMondayWeekStart())}
        >
          Semana atual
        </Button>
      </div>

      <div className="flex min-w-[220px] flex-col gap-1">
        <Label htmlFor={dateInputId} className="text-xs text-muted-foreground">
          Ir para a semana de
        </Label>
        <div className="relative">
          <CalendarDays
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id={dateInputId}
            type="date"
            value={weekStart}
            disabled={pending}
            className="min-h-[44px] pl-9"
            aria-label={`Selecionar semana da agenda, intervalo ${formatWeekRangeLabel(weekStart)}`}
            onChange={handleDateChange}
          />
        </div>
        <p className="text-[11px] text-muted-foreground">
          Escolha qualquer dia — usamos a semana de segunda a domingo que o contém.
        </p>
      </div>
    </div>
  );
}
