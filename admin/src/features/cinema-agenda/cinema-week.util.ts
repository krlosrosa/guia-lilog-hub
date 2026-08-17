function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
}

export function isMondayWeekStart(weekStart: string): boolean {
  const date = new Date(`${weekStart}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return date.getUTCDay() === 1;
}

export function weekEndFromStart(weekStart: string): string {
  return addDaysToIsoDate(weekStart, 6);
}

export function getCurrentMondayWeekStart(reference = new Date()): string {
  const utcDay = reference.getUTCDay();
  const diff = utcDay === 0 ? -6 : 1 - utcDay;
  const monday = new Date(reference);
  monday.setUTCDate(reference.getUTCDate() + diff);
  return toIsoDate(monday);
}

/** Snaps any ISO date to the Monday of that calendar week (UTC). */
export function weekStartFromIsoDate(isoDate: string): string | null {
  const trimmed = isoDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return null;
  }

  const date = new Date(`${trimmed}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return getCurrentMondayWeekStart(date);
}

export function addWeeksToWeekStart(weekStart: string, weeks: number): string {
  return addDaysToIsoDate(weekStart, weeks * 7);
}

export function parseWeekStartFromSearchParam(
  value: string | undefined,
): string {
  const trimmed = value?.trim();
  if (trimmed && isMondayWeekStart(trimmed)) {
    return trimmed;
  }

  return getCurrentMondayWeekStart();
}

export function isCurrentWeek(weekStart: string): boolean {
  return weekStart === getCurrentMondayWeekStart();
}

const shortDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
});

const shortDateWithYearFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function formatShortDate(isoDate: string, includeYear: boolean): string {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  const formatted = (includeYear ? shortDateWithYearFormatter : shortDateFormatter)
    .format(date)
    .replace(/\./g, '');
  return formatted;
}

export function formatWeekRangeLabel(weekStart: string): string {
  const weekEnd = weekEndFromStart(weekStart);
  const startYear = new Date(`${weekStart}T12:00:00.000Z`).getUTCFullYear();
  const endYear = new Date(`${weekEnd}T12:00:00.000Z`).getUTCFullYear();
  const includeYear = startYear !== endYear;

  const startLabel = formatShortDate(weekStart, includeYear);
  const endLabel = formatShortDate(weekEnd, true);
  return `${startLabel} – ${endLabel}`;
}

export function formatCollectionTimestamp(iso: string | null): string {
  if (!iso) {
    return 'Nunca';
  }

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return 'Nunca';
  }

  const now = new Date();
  const isToday =
    date.getUTCDate() === now.getUTCDate() &&
    date.getUTCMonth() === now.getUTCMonth() &&
    date.getUTCFullYear() === now.getUTCFullYear();

  if (isToday) {
    return `Hoje, ${new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date)}`;
  }

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
