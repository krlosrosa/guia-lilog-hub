export type GeoPoint = {
  lat: number;
  lng: number;
};

const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_TIMEOUT_MS = 5000;
const MIN_REQUEST_GAP_MS = 1000;
const USER_AGENT =
  'Guia Comercial Admin/1.0 (contato@guiacomercial.com.br)';

let lastRequestAt = 0;

async function waitForThrottle(): Promise<void> {
  const now = Date.now();
  const elapsed = now - lastRequestAt;
  if (lastRequestAt > 0 && elapsed < MIN_REQUEST_GAP_MS) {
    await new Promise((resolve) =>
      setTimeout(resolve, MIN_REQUEST_GAP_MS - elapsed),
    );
  }
  lastRequestAt = Date.now();
}

async function searchNominatim(query: string): Promise<GeoPoint | null> {
  const trimmed = query.trim();
  if (!trimmed) {
    return null;
  }

  const normalizedQuery = /(?:Brasil|Brazil)\b/i.test(trimmed)
    ? trimmed
    : `${trimmed}, Brasil`;

  await waitForThrottle();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), NOMINATIM_TIMEOUT_MS);

  try {
    const params = new URLSearchParams({
      format: 'json',
      q: normalizedQuery,
      limit: '1',
      countrycodes: 'br',
    });

    const response = await fetch(`${NOMINATIM_BASE_URL}?${params.toString()}`, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
      },
    });

    const results = (await response.json()) as Array<{
      lat: string;
      lon: string;
    }>;

    if (!Array.isArray(results) || results.length === 0) {
      return null;
    }

    const first = results[0];
    if (!first) {
      return null;
    }

    const lat = Number.parseFloat(first.lat);
    const lng = Number.parseFloat(first.lon);

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return null;
    }

    return { lat, lng };
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function geocodeAddress(query: string): Promise<GeoPoint | null> {
  return searchNominatim(query);
}

export async function geocodeCity(
  city: string,
  stateCode: string,
): Promise<GeoPoint | null> {
  const trimmedCity = city.trim();
  const trimmedState = stateCode.trim();
  if (!trimmedCity || !trimmedState) {
    return null;
  }

  return searchNominatim(`${trimmedCity}, ${trimmedState}, Brazil`);
}
