const DAY_LABELS: Record<string, string> = {
  monday: 'Segunda',
  tuesday: 'Terça',
  wednesday: 'Quarta',
  thursday: 'Quinta',
  friday: 'Sexta',
  saturday: 'Sábado',
  sunday: 'Domingo',
};

const DAY_ORDER = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

export type BusinessHoursDay =
  | { closed: true }
  | { intervals: { open: string; close: string }[] };

export type BusinessHours = Partial<Record<(typeof DAY_ORDER)[number], BusinessHoursDay>>;

export interface BusinessHoursRow {
  dayKey: (typeof DAY_ORDER)[number];
  label: string;
  value: string;
  isToday: boolean;
}

function formatTime(time: string): string {
  return time;
}

function formatDayValue(day: BusinessHoursDay | undefined): string {
  if (!day) {
    return '—';
  }

  if ('closed' in day && day.closed) {
    return 'Fechado';
  }

  if ('intervals' in day && day.intervals.length > 0) {
    return day.intervals
      .map((interval) => `${formatTime(interval.open)} – ${formatTime(interval.close)}`)
      .join(', ');
  }

  return '—';
}

function getTodayKey(): (typeof DAY_ORDER)[number] {
  const dayIndex = new Date().getDay();
  const map: (typeof DAY_ORDER)[number][] = [
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
  ];

  return map[dayIndex] ?? 'monday';
}

export function buildBusinessHoursRows(
  businessHours: BusinessHours | null | undefined,
): BusinessHoursRow[] {
  const todayKey = getTodayKey();

  return DAY_ORDER.map((dayKey) => ({
    dayKey,
    label: DAY_LABELS[dayKey] ?? dayKey,
    value: formatDayValue(businessHours?.[dayKey]),
    isToday: dayKey === todayKey,
  }));
}

export function getTodayHoursLabel(
  businessHours: BusinessHours | null | undefined,
): string | null {
  const today = buildBusinessHoursRows(businessHours).find((row) => row.isToday);
  if (!today || today.value === '—') {
    return null;
  }

  return today.value;
}

export function buildMapsUrl(input: {
  lat: number | null;
  lng: number | null;
  addressSummary: string | null;
}): string | null {
  if (input.lat != null && input.lng != null) {
    return `https://www.google.com/maps/search/?api=1&query=${input.lat},${input.lng}`;
  }

  if (input.addressSummary) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(input.addressSummary)}`;
  }

  return null;
}

export function normalizePhoneHref(phone: string | null | undefined): string | null {
  if (!phone) {
    return null;
  }

  const digits = phone.replace(/\D/g, '');
  if (!digits) {
    return null;
  }

  return `tel:+${digits.startsWith('55') ? digits : `55${digits}`}`;
}

export function normalizeWhatsAppHref(
  whatsapp: string | null | undefined,
): string | null {
  if (!whatsapp) {
    return null;
  }

  const digits = whatsapp.replace(/\D/g, '');
  if (!digits) {
    return null;
  }

  return `https://wa.me/${digits.startsWith('55') ? digits : `55${digits}`}`;
}

export function buildCategoryLine(input: {
  category: string | null;
  categoryName: string | null;
  subcategoryName: string | null;
  getCategoryLabel: (category: string | null) => string;
}): string {
  const parts = [
    input.getCategoryLabel(input.category),
    input.categoryName,
    input.subcategoryName,
  ].filter(Boolean);

  return [...new Set(parts)].join(' · ');
}

export function buildFullAddress(input: {
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  addressCity: string | null;
  addressState: string | null;
  cep: string | null;
}): string | null {
  const line1 = [input.street, input.number].filter(Boolean).join(', ');
  const line2 = [
    input.neighborhood,
    input.addressCity && input.addressState
      ? `${input.addressCity}, ${input.addressState}`
      : input.addressCity ?? input.addressState,
    input.cep ? `CEP ${input.cep}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const parts = [line1, input.complement, line2].filter(Boolean);
  if (parts.length === 0) {
    return null;
  }

  return parts.join(' — ');
}
