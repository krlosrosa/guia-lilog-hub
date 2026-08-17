const ISO_DATE_TIME_PATTERN = /^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}):(\d{2})/;

export type ExtractedMoment = {
  date: string;
  startTime: string;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null;
}

export function textOrNull(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }

  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function pickString(
  record: Record<string, unknown>,
  keys: readonly string[],
): string | null {
  for (const [key, value] of Object.entries(record)) {
    if (!keys.includes(key.toLowerCase())) {
      continue;
    }

    const text = textOrNull(value);
    if (text) {
      return text;
    }
  }

  return null;
}

// Only a literal date-time is split: guessing a calendar day out of an
// ambiguous string would invent data the page never published.
export function splitDateTime(value: unknown): ExtractedMoment | null {
  const text = textOrNull(value);
  if (!text) {
    return null;
  }

  const match = ISO_DATE_TIME_PATTERN.exec(text);
  if (!match) {
    return null;
  }

  const [, date, hours, minutes] = match;
  if (!date || !hours || !minutes) {
    return null;
  }

  return { date, startTime: `${hours.padStart(2, '0')}:${minutes}` };
}

function parseDecimalAmount(text: string): number | null {
  const cleaned = text.replace(/[^\d.,-]/g, '');
  if (!cleaned) {
    return null;
  }

  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned;

  const amount = Number.parseFloat(normalized);
  return Number.isFinite(amount) ? amount : null;
}

// Structured payloads publish prices in currency units; the extraction contract
// carries cents.
export function parseAmountToCents(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.round(value * 100) : null;
  }

  const text = textOrNull(value);
  if (!text) {
    return null;
  }

  const amount = parseDecimalAmount(text);
  return amount === null ? null : Math.round(amount * 100);
}
