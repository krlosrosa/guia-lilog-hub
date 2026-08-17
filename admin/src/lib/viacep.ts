export type ViaCepResult = {
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
  lat?: number;
  lng?: number;
};

const VIACEP_TIMEOUT_MS = 3000;
const BRASIL_API_CEP_BASE_URL = 'https://brasilapi.com.br/api/cep/v2';

function normalizeCep(cep: string): string {
  return cep.replace(/\D/g, '').slice(0, 8);
}

type ViaCepApiResponse = ViaCepResult & { erro?: boolean };

async function fetchViaCepAddress(
  normalizedCep: string,
  signal: AbortSignal,
): Promise<ViaCepResult | null> {
  const response = await fetch(
    `https://viacep.com.br/ws/${normalizedCep}/json/`,
    { signal },
  );
  const data = (await response.json()) as ViaCepApiResponse;

  if (data.erro === true) {
    return null;
  }

  return {
    logradouro: data.logradouro ?? '',
    bairro: data.bairro ?? '',
    localidade: data.localidade ?? '',
    uf: data.uf ?? '',
  };
}

type BrasilApiCepResponse = {
  location?: {
    coordinates?: {
      latitude?: string | number;
      longitude?: string | number;
    };
  };
};

async function fetchBrasilApiCepCoordinates(
  normalizedCep: string,
  signal: AbortSignal,
): Promise<{ lat: number; lng: number } | null> {
  try {
    const response = await fetch(`${BRASIL_API_CEP_BASE_URL}/${normalizedCep}`, {
      signal,
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as BrasilApiCepResponse;
    const lat = Number.parseFloat(String(data.location?.coordinates?.latitude ?? ''));
    const lng = Number.parseFloat(String(data.location?.coordinates?.longitude ?? ''));

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return null;
    }

    return { lat, lng };
  } catch {
    return null;
  }
}

export async function fetchViaCep(cep: string): Promise<ViaCepResult | null> {
  const normalized = normalizeCep(cep);
  if (normalized.length !== 8) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), VIACEP_TIMEOUT_MS);

  try {
    const [address, coordinates] = await Promise.all([
      fetchViaCepAddress(normalized, controller.signal),
      fetchBrasilApiCepCoordinates(normalized, controller.signal),
    ]);

    if (address === null) {
      return null;
    }

    return {
      ...address,
      lat: coordinates?.lat,
      lng: coordinates?.lng,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
