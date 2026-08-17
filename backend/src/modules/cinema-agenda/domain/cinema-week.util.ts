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

export function isSessionWithinWeek(
  sessionDate: string,
  weekStart: string,
): boolean {
  const weekEnd = weekEndFromStart(weekStart);
  return sessionDate >= weekStart && sessionDate <= weekEnd;
}

/** Monday (UTC) of the week containing the reference date. */
export function currentWeekStartUtc(referenceDate = new Date()): string {
  const date = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate(),
      12,
      0,
      0,
      0,
    ),
  );
  const day = date.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  date.setUTCDate(date.getUTCDate() + diffToMonday);
  return toIsoDate(date);
}
