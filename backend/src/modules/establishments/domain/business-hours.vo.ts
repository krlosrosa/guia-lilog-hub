import { z } from 'zod';

export const BUSINESS_HOURS_DAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

export type BusinessHoursDayKey = (typeof BUSINESS_HOURS_DAYS)[number];

export interface BusinessHoursInterval {
  open: string;
  close: string;
}

export type BusinessHoursDay =
  | { closed: true }
  | { intervals: BusinessHoursInterval[] };

export type BusinessHours = Partial<Record<BusinessHoursDayKey, BusinessHoursDay>>;

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function isOpenDay(
  dayValue: z.infer<typeof BusinessHoursDaySchema>,
): dayValue is { intervals: BusinessHoursInterval[] } {
  return 'intervals' in dayValue;
}

function validateDayIntervals(intervals: BusinessHoursInterval[]): void {
  if (intervals.length === 0) {
    throw new Error('Business hours day must have at least one interval');
  }

  const normalized = intervals.map((interval) => {
    if (!TIME_PATTERN.test(interval.open) || !TIME_PATTERN.test(interval.close)) {
      throw new Error('Business hours must use HH:mm format');
    }

    const openMinutes = timeToMinutes(interval.open);
    const closeMinutes = timeToMinutes(interval.close);

    if (openMinutes >= closeMinutes) {
      throw new Error('Business hours open time must be before close time');
    }

    return { open: openMinutes, close: closeMinutes };
  });

  const sorted = [...normalized].sort((a, b) => a.open - b.open);

  for (let index = 1; index < sorted.length; index += 1) {
    if (sorted[index].open < sorted[index - 1].close) {
      throw new Error('Business hours intervals must not overlap');
    }
  }
}

const BusinessHoursIntervalSchema = z.object({
  open: z.string(),
  close: z.string(),
});

const BusinessHoursDaySchema = z.union([
  z.object({ closed: z.literal(true) }),
  z.object({
    intervals: z.array(BusinessHoursIntervalSchema).min(1),
  }),
]);

const BusinessHoursSchema = z.record(z.string(), BusinessHoursDaySchema);

export class BusinessHoursValue {
  private constructor(private readonly value: BusinessHours) {}

  static create(raw: BusinessHours | null | undefined): BusinessHoursValue {
    if (raw === null || raw === undefined) {
      return new BusinessHoursValue({});
    }

    const parsed = BusinessHoursSchema.parse(raw);

    for (const day of BUSINESS_HOURS_DAYS) {
      const dayValue = parsed[day];
      if (dayValue && isOpenDay(dayValue)) {
        validateDayIntervals(dayValue.intervals);
      }
    }

    return new BusinessHoursValue(parsed);
  }

  toPlain(): BusinessHours {
    return { ...this.value };
  }

  toJSON(): BusinessHours {
    return this.toPlain();
  }

  equals(other: BusinessHoursValue): boolean {
    return JSON.stringify(this.value) === JSON.stringify(other.value);
  }

  isOpenAt(referenceDate: Date = new Date()): boolean {
    const dayKeys = [
      'sunday',
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
    ] as const;
    const dayKey = dayKeys[referenceDate.getDay()];
    const dayValue = this.value[dayKey];

    if (!dayValue || 'closed' in dayValue) {
      return false;
    }

    const minutes = referenceDate.getHours() * 60 + referenceDate.getMinutes();

    return dayValue.intervals.some((interval) => {
      const openMinutes = timeToMinutes(interval.open);
      const closeMinutes = timeToMinutes(interval.close);
      return minutes >= openMinutes && minutes < closeMinutes;
    });
  }
}
