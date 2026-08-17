import type { BusinessHours, BusinessHoursDay } from '~/features/establishment-owner/establishment.types';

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

export const BUSINESS_HOURS_DAY_LABELS: Record<BusinessHoursDayKey, string> = {
  monday: 'Segunda',
  tuesday: 'Terça',
  wednesday: 'Quarta',
  thursday: 'Quinta',
  friday: 'Sexta',
  saturday: 'Sábado',
  sunday: 'Domingo',
};

export type BusinessHoursDayEditorState = {
  isOpen: boolean;
  intervals: Array<{ open: string; close: string }>;
};

export type BusinessHoursEditorState = Record<
  BusinessHoursDayKey,
  BusinessHoursDayEditorState
>;

const DEFAULT_OPEN = '09:00';
const DEFAULT_CLOSE = '18:00';

export function createDefaultDayState(
  isOpen = true,
): BusinessHoursDayEditorState {
  return {
    isOpen,
    intervals: [{ open: DEFAULT_OPEN, close: DEFAULT_CLOSE }],
  };
}

export function createDefaultBusinessHoursEditorState(): BusinessHoursEditorState {
  return {
    monday: createDefaultDayState(true),
    tuesday: createDefaultDayState(true),
    wednesday: createDefaultDayState(true),
    thursday: createDefaultDayState(true),
    friday: createDefaultDayState(true),
    saturday: createDefaultDayState(true),
    sunday: createDefaultDayState(false),
  };
}

export function parseBusinessHoursToEditorState(
  businessHours: BusinessHours | null | undefined,
): BusinessHoursEditorState {
  const defaults = createDefaultBusinessHoursEditorState();

  if (!businessHours) {
    return defaults;
  }

  for (const day of BUSINESS_HOURS_DAYS) {
    const value = businessHours[day];
    if (!value) {
      continue;
    }

    if ('closed' in value && value.closed) {
      defaults[day] = { isOpen: false, intervals: [{ open: DEFAULT_OPEN, close: DEFAULT_CLOSE }] };
      continue;
    }

    if ('intervals' in value && value.intervals.length > 0) {
      defaults[day] = {
        isOpen: true,
        intervals: value.intervals.map((interval) => ({
          open: interval.open,
          close: interval.close,
        })),
      };
    }
  }

  return defaults;
}

export function serializeBusinessHoursEditorState(
  state: BusinessHoursEditorState,
): BusinessHours {
  const result: BusinessHours = {};

  for (const day of BUSINESS_HOURS_DAYS) {
    const dayState = state[day];
    if (!dayState.isOpen) {
      result[day] = { closed: true };
      continue;
    }

    const intervals = dayState.intervals.filter(
      (interval) => interval.open && interval.close,
    );

    if (intervals.length > 0) {
      result[day] = { intervals };
    }
  }

  return result;
}

export function isBusinessHoursDayClosed(day: BusinessHoursDay | undefined): boolean {
  return day !== undefined && 'closed' in day && day.closed === true;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function validateBusinessHoursEditorState(
  state: BusinessHoursEditorState,
): string | null {
  for (const day of BUSINESS_HOURS_DAYS) {
    const dayState = state[day];
    if (!dayState.isOpen) {
      continue;
    }

    const normalized: Array<{ open: number; close: number }> = [];

    for (const interval of dayState.intervals) {
      if (!TIME_PATTERN.test(interval.open) || !TIME_PATTERN.test(interval.close)) {
        return 'Use horários no formato HH:mm.';
      }

      const openMinutes = timeToMinutes(interval.open);
      const closeMinutes = timeToMinutes(interval.close);

      if (openMinutes >= closeMinutes) {
        return 'O horário de abertura deve ser anterior ao de fechamento.';
      }

      normalized.push({ open: openMinutes, close: closeMinutes });
    }

    const sorted = [...normalized].sort((a, b) => a.open - b.open);

    for (let index = 1; index < sorted.length; index += 1) {
      if (sorted[index].open < sorted[index - 1].close) {
        return `Horários sobrepostos em ${BUSINESS_HOURS_DAY_LABELS[day]}.`;
      }
    }
  }

  return null;
}

export function businessHoursValidationMessage(error: unknown): string {
  if (error instanceof Error) {
    if (error.message === 'INVALID_TIME') {
      return 'Use horários no formato HH:mm.';
    }
    if (error.message === 'INVALID_RANGE') {
      return 'O horário de abertura deve ser anterior ao de fechamento.';
    }
  }

  return 'Verifique os horários de atendimento.';
}
