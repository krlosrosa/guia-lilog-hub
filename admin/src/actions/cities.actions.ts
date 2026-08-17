'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';

import {
  actionFailure,
  type ActionResult,
} from '~/lib/action-result';
import { apiClient, apiMutateJson } from '~/lib/api-client';
import { assertSuperAdmin } from '~/lib/assert-role';

import {
  CITY_DUPLICATE_REASON,
  CITY_HOSTNAME_DUPLICATE_REASON,
  CITY_SLUG_DUPLICATE_REASON,
  type CityDto,
  type ListCitiesParams,
  type PaginatedCities,
} from '~/features/cities/city.types';

const CITIES_PATH = '/cidades';

function buildListQuery(params: ListCitiesParams): string {
  const searchParams = new URLSearchParams();
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  searchParams.set('page', String(page));
  searchParams.set('limit', String(limit));
  if (params.search) {
    searchParams.set('search', params.search);
  }
  if (params.stateCode) {
    searchParams.set('stateCode', params.stateCode);
  }
  if (params.isActive !== undefined) {
    searchParams.set('isActive', String(params.isActive));
  }
  return searchParams.toString();
}

export async function listCities(
  params: ListCitiesParams = {},
): Promise<PaginatedCities> {
  await assertSuperAdmin();
  const query = buildListQuery(params);
  return apiClient.get<PaginatedCities>(`/v1/cities?${query}`);
}

export async function getCityById(id: string): Promise<CityDto | null> {
  await assertSuperAdmin();
  let page = 1;
  const limit = 100;
  while (page <= 20) {
    const batch = await listCities({ page, limit });
    const found = batch.data.find((city) => city.id === id);
    if (found) {
      return found;
    }
    if (page >= batch.meta.totalPages) {
      break;
    }
    page += 1;
  }
  return null;
}

export async function getCityByIdOrNotFound(id: string): Promise<CityDto> {
  const city = await getCityById(id);
  if (!city) {
    notFound();
  }
  return city;
}

export async function toggleCityStatus(
  id: string,
  isActive: boolean,
): Promise<ActionResult<CityDto>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<{ city: CityDto }>(
    `/v1/cities/${id}/status`,
    'PATCH',
    { isActive },
  );
  if (!result.ok) {
    return actionFailure('Não foi possível atualizar o status.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidatePath(CITIES_PATH);
  return { ok: true, data: result.data.city };
}

type CityMutationBody = {
  name: string;
  stateCode: string;
  slug: string;
  hostname: string | null;
};

const DUPLICATE_MESSAGE =
  'Já existe uma cidade com este nome e UF. Ajuste os dados ou edite o registro existente.';
const SLUG_DUPLICATE_MESSAGE =
  'Já existe uma cidade com este slug. Escolha outro identificador.';
const HOSTNAME_DUPLICATE_MESSAGE =
  'Já existe uma cidade com este hostname. Escolha outro domínio.';

function mapConflictFailure(
  reason: string | undefined,
  fallbackMessage: string,
): ActionResult<CityDto> {
  if (reason === CITY_DUPLICATE_REASON) {
    return actionFailure(DUPLICATE_MESSAGE, {
      reason: CITY_DUPLICATE_REASON,
      statusCode: 409,
    });
  }

  if (reason === CITY_SLUG_DUPLICATE_REASON) {
    return actionFailure(SLUG_DUPLICATE_MESSAGE, {
      reason: CITY_SLUG_DUPLICATE_REASON,
      statusCode: 409,
    });
  }

  if (reason === CITY_HOSTNAME_DUPLICATE_REASON) {
    return actionFailure(HOSTNAME_DUPLICATE_MESSAGE, {
      reason: CITY_HOSTNAME_DUPLICATE_REASON,
      statusCode: 409,
    });
  }

  return actionFailure(fallbackMessage, {
    reason,
    statusCode: 409,
  });
}

function parseCityMutationBody(formData: FormData): CityMutationBody {
  const name = String(formData.get('name') ?? '').trim();
  const stateCode = String(formData.get('stateCode') ?? '')
    .trim()
    .toUpperCase();
  const slug = String(formData.get('slug') ?? '').trim().toLowerCase();
  const hostnameRaw = String(formData.get('hostname') ?? '').trim();

  return {
    name,
    stateCode,
    slug,
    hostname: hostnameRaw.length > 0 ? hostnameRaw.toLowerCase() : null,
  };
}

export async function createCity(
  input: CityMutationBody,
): Promise<ActionResult<CityDto>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<{ city: CityDto }>(
    '/v1/cities',
    'POST',
    input,
  );
  if (!result.ok) {
    if (result.status === 409) {
      return mapConflictFailure(
        result.payload.reason,
        'Não foi possível criar a cidade.',
      );
    }
    return actionFailure('Não foi possível criar a cidade.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidatePath(CITIES_PATH);
  return { ok: true, data: result.data.city };
}

export async function updateCity(
  id: string,
  input: CityMutationBody,
): Promise<ActionResult<CityDto>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<{ city: CityDto }>(
    `/v1/cities/${id}`,
    'PATCH',
    input,
  );
  if (!result.ok) {
    if (result.status === 409) {
      return mapConflictFailure(
        result.payload.reason,
        'Não foi possível salvar a cidade.',
      );
    }
    return actionFailure('Não foi possível salvar a cidade.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidatePath(CITIES_PATH);
  revalidatePath(`${CITIES_PATH}/${id}/editar`);
  return { ok: true, data: result.data.city };
}

export async function createCityAction(
  _prev: ActionResult<CityDto> | null,
  formData: FormData,
): Promise<ActionResult<CityDto>> {
  const result = await createCity(parseCityMutationBody(formData));
  if (result.ok) {
    redirect(CITIES_PATH);
  }
  return result;
}

export async function updateCityAction(
  id: string,
  _prev: ActionResult<CityDto> | null,
  formData: FormData,
): Promise<ActionResult<CityDto>> {
  const result = await updateCity(id, parseCityMutationBody(formData));
  if (result.ok) {
    redirect(CITIES_PATH);
  }
  return result;
}
