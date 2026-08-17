'use client';

import { formatWeekRangeLabel } from '~/lib/cinema-filters';

interface CinemaWeekNavigatorProps {
  weekStart: string;
  weekEnd: string;
  navigableWeeks: string[];
  onWeekChange: (weekStart: string) => void;
}

function ChevronIcon({ direction }: { direction: 'left' | 'right' }) {
  return (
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
      {direction === 'left' ? (
        <path d="M12.5 15 7.5 10l5-5" />
      ) : (
        <path d="M7.5 15 12.5 10 7.5 5" />
      )}
    </svg>
  );
}

export function CinemaWeekNavigator({
  weekStart,
  weekEnd,
  navigableWeeks,
  onWeekChange,
}: CinemaWeekNavigatorProps) {
  const currentIndex = navigableWeeks.indexOf(weekStart);
  const hasPrevious = currentIndex > 0;
  const hasNext =
    currentIndex >= 0
      ? currentIndex < navigableWeeks.length - 1
      : navigableWeeks.some((week) => week > weekStart);

  return (
    <div
      data-component="CinemaWeekNavigator"
      className="mt-5 flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-1.5 backdrop-blur-md"
    >
      <button
        type="button"
        aria-label="Semana anterior"
        disabled={!hasPrevious}
        onClick={() => {
          if (hasPrevious) {
            onWeekChange(navigableWeeks[currentIndex - 1]!);
          }
        }}
        className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl text-neutral-300 transition-all hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronIcon direction="left" />
      </button>
      <div className="min-w-0 flex-1 rounded-xl bg-black/25 px-3 py-2.5 text-center">
        <p className="text-sm font-semibold tracking-tight text-white">
          {formatWeekRangeLabel(weekStart, weekEnd)}
        </p>
        <p className="mt-0.5 text-[11px] font-medium text-neutral-400">
          Segunda a domingo
        </p>
      </div>
      <button
        type="button"
        aria-label="Próxima semana"
        disabled={!hasNext}
        onClick={() => {
          if (!hasNext) {
            return;
          }

          if (currentIndex >= 0) {
            onWeekChange(navigableWeeks[currentIndex + 1]!);
            return;
          }

          const nextWeek = navigableWeeks.find((week) => week > weekStart);
          if (nextWeek) {
            onWeekChange(nextWeek);
          }
        }}
        className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl text-neutral-300 transition-all hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronIcon direction="right" />
      </button>
    </div>
  );
}
