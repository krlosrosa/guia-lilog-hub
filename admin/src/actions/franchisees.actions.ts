'use server';

import { revalidatePath } from 'next/cache';
import { cache } from 'react';
import { notFound } from 'next/navigation';

import { listCities } from '~/actions/cities.actions';
import {
  actionFailure,
  type ActionError,
  type ActionResult,
} from '~/lib/action-result';
import { apiClient, apiMutateJson, apiRaw } from '~/lib/api-client';
import { assertFranchisee, assertSuperAdmin } from '~/lib/assert-role';

import type { CityDto } from '~/features/cities/city.types';
import {
  FRANCHISEE_CITY_INACTIVE_REASON,
  FRANCHISEE_CITY_OCCUPIED_REASON,
  FRANCHISEE_EMAIL_DUPLICATE_REASON,
  FRANCHISEE_LAST_CITY_REASON,
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_REACTIVATION_CONFLICT_REASON,
  type CreateFranchiseeResult,
  type FranchiseeDetailDto,
  type FranchiseeDto,
  type FranchiseeMeDto,
  type ListFranchiseesParams,
  type PaginatedFranchisees,
} from '~/features/franchisees/franchisee.types';
import { franchiseeCreateFormSchema } from '~/features/franchisees/franchisee-create-form.schema';
import { franchiseeEditFormSchema } from '~/features/franchisees/franchisee-edit-form.schema';

const FRANCHISEES_PATH = '/franqueados';

function buildListQuery(params: ListFranchiseesParams): string {
  const searchParams = new URLSearchParams();
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  searchParams.set('page', String(page));
  searchParams.set('limit', String(limit));
  if (params.search) {
    searchParams.set('search', params.search);
  }
  if (params.cityId) {
    searchParams.set('cityId', params.cityId);
  }
  if (params.isActive !== undefined) {
    searchParams.set('isActive', String(params.isActive));
  }
  return searchParams.toString();
}

export async function listFranchisees(
  params: ListFranchiseesParams = {},
): Promise<PaginatedFranchisees> {
  await assertSuperAdmin();
  const query = buildListQuery(params);
  return apiClient.get<PaginatedFranchisees>(`/v1/franchisees?${query}`);
}

export async function toggleFranchiseeStatus(
  id: string,
  isActive: boolean,
): Promise<ActionResult<FranchiseeDto>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<{ franchisee: FranchiseeDto }>(
    `/v1/franchisees/${id}/status`,
    'PATCH',
    { isActive },
  );
  if (!result.ok) {
    if (result.payload.reason === FRANCHISEE_REACTIVATION_CONFLICT_REASON) {
      return actionFailure(
        'Não foi possível reativar: uma ou mais cidades já possuem outro franqueado ativo.',
        {
          reason: FRANCHISEE_REACTIVATION_CONFLICT_REASON,
          statusCode: result.status,
        },
      );
    }
    if (result.payload.reason === FRANCHISEE_NOT_FOUND_REASON) {
      return actionFailure('Franqueado não encontrado.', {
        reason: FRANCHISEE_NOT_FOUND_REASON,
        statusCode: result.status,
      });
    }
    return actionFailure('Não foi possível atualizar o status.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidatePath(FRANCHISEES_PATH);
  return { ok: true, data: result.data.franchisee };
}

const EMAIL_DUPLICATE_MESSAGE =
  'Este e-mail já está cadastrado na plataforma.';
const CITY_INACTIVE_MESSAGE =
  'A cidade selecionada está inativa ou não existe. Escolha outra cidade ativa.';

function formatCityLabel(city: Pick<CityDto, 'name' | 'stateCode'>): string {
  return `${city.name} — ${city.stateCode}`;
}

async function buildCityOccupiedMessage(cityId: string): Promise<string> {
  const [citiesResult, franchiseesResult] = await Promise.all([
    listCities({ page: 1, limit: 100, isActive: true }),
    listFranchisees({ cityId, isActive: true, limit: 1 }),
  ]);

  const city = citiesResult.data.find((item) => item.id === cityId);
  const occupant = franchiseesResult.data[0];
  const cityLabel = city ? formatCityLabel(city) : 'Esta cidade';

  if (occupant) {
    return `${cityLabel} já possui franqueado ativo (${occupant.name}). Escolha outra cidade ou desative o franqueado atual.`;
  }

  return `${cityLabel} já possui franqueado ativo. Escolha outra cidade ou desative o franqueado atual.`;
}

export async function listAvailableCitiesForFranchiseeCreate(): Promise<
  CityDto[]
> {
  await assertSuperAdmin();
  const citiesResult = await listCities({ page: 1, limit: 100, isActive: true });

  const availability = await Promise.all(
    citiesResult.data.map(async (city) => {
      const occupied = await listFranchisees({
        cityId: city.id,
        isActive: true,
        limit: 1,
      });
      return occupied.meta.total === 0 ? city : null;
    }),
  );

  return availability.filter((city): city is CityDto => city !== null);
}

type CreateFranchiseeInput = {
  name: string;
  email: string;
  phone: string;
  commissionRate: number;
  cityId: string;
  cityLabel: string;
};

export async function createFranchisee(
  input: CreateFranchiseeInput,
): Promise<ActionResult<CreateFranchiseeResult>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<{
    franchisee: FranchiseeDto;
    temporaryPassword: string;
  }>('/v1/franchisees', 'POST', {
    name: input.name,
    email: input.email,
    phone: input.phone,
    commissionRate: input.commissionRate,
    cityIds: [input.cityId],
  });

  if (!result.ok) {
    if (result.payload.reason === FRANCHISEE_EMAIL_DUPLICATE_REASON) {
      return actionFailure(EMAIL_DUPLICATE_MESSAGE, {
        reason: FRANCHISEE_EMAIL_DUPLICATE_REASON,
        statusCode: result.status,
      });
    }

    if (result.payload.reason === FRANCHISEE_CITY_OCCUPIED_REASON) {
      return actionFailure(await buildCityOccupiedMessage(input.cityId), {
        reason: FRANCHISEE_CITY_OCCUPIED_REASON,
        statusCode: result.status,
      });
    }

    if (result.payload.reason === FRANCHISEE_CITY_INACTIVE_REASON) {
      return actionFailure(CITY_INACTIVE_MESSAGE, {
        reason: FRANCHISEE_CITY_INACTIVE_REASON,
        statusCode: result.status,
      });
    }

    return actionFailure('Não foi possível cadastrar o franqueado.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidatePath(FRANCHISEES_PATH);
  return {
    ok: true,
    data: {
      franchisee: result.data.franchisee,
      temporaryPassword: result.data.temporaryPassword,
      email: input.email,
      cityLabel: input.cityLabel,
    },
  };
}

function parseCreateFranchiseeFormData(
  formData: FormData,
  cityLabel: string,
):
  | { ok: true; data: CreateFranchiseeInput }
  | { ok: false; error: ActionError } {
  const parsed = franchiseeCreateFormSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    phone: formData.get('phone'),
    commissionRate: formData.get('commissionRate'),
    cityId: formData.get('cityId'),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: {
        message: firstIssue?.message ?? 'Verifique os campos do formulário.',
      },
    };
  }

  return {
    ok: true,
    data: {
      ...parsed.data,
      cityLabel,
    },
  };
}

export async function createFranchiseeAction(
  cityLabelById: Record<string, string>,
  _prev: ActionResult<CreateFranchiseeResult> | null,
  formData: FormData,
): Promise<ActionResult<CreateFranchiseeResult>> {
  const cityId = String(formData.get('cityId') ?? '');
  const cityLabel = cityLabelById[cityId] ?? 'a cidade selecionada';
  const parsed = parseCreateFranchiseeFormData(formData, cityLabel);

  if (!parsed.ok) {
    return actionFailure(parsed.error.message);
  }

  return createFranchisee(parsed.data);
}

function franchiseeEditPath(id: string): string {
  return `/franqueados/${id}/editar`;
}

export async function getFranchiseeById(
  id: string,
): Promise<FranchiseeDetailDto | null> {
  await assertSuperAdmin();
  const response = await apiRaw(`/v1/franchisees/${id}`);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Failed to load franchisee (${response.status})`);
  }
  const body = (await response.json()) as { franchisee: FranchiseeDetailDto };
  return body.franchisee;
}

export async function getFranchiseeByIdOrNotFound(
  id: string,
): Promise<FranchiseeDetailDto> {
  const franchisee = await getFranchiseeById(id);
  if (!franchisee) {
    notFound();
  }
  return franchisee;
}

export async function listAvailableCitiesForFranchiseeLink(
  franchiseeId: string,
  linkedCityIds: string[],
): Promise<CityDto[]> {
  await assertSuperAdmin();
  const citiesResult = await listCities({ page: 1, limit: 100, isActive: true });
  const linkedSet = new Set(linkedCityIds);

  const availability = await Promise.all(
    citiesResult.data
      .filter((city) => !linkedSet.has(city.id))
      .map(async (city) => {
        const occupied = await listFranchisees({
          cityId: city.id,
          isActive: true,
          limit: 1,
        });
        const occupant = occupied.data[0];
        if (occupant && occupant.id !== franchiseeId) {
          return null;
        }
        return city;
      }),
  );

  return availability.filter((city): city is CityDto => city !== null);
}

export async function updateFranchisee(
  id: string,
  input: { name: string; phone: string; commissionRate: number },
): Promise<ActionResult<FranchiseeDto>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<{ franchisee: FranchiseeDto }>(
    `/v1/franchisees/${id}`,
    'PATCH',
    input,
  );

  if (!result.ok) {
    if (result.payload.reason === FRANCHISEE_NOT_FOUND_REASON) {
      return actionFailure('Franqueado não encontrado.', {
        reason: FRANCHISEE_NOT_FOUND_REASON,
        statusCode: result.status,
      });
    }
    return actionFailure('Não foi possível salvar as alterações.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidatePath(FRANCHISEES_PATH);
  revalidatePath(franchiseeEditPath(id));
  return { ok: true, data: result.data.franchisee };
}

export async function updateFranchiseeAction(
  franchiseeId: string,
  _prev: ActionResult<FranchiseeDto> | null,
  formData: FormData,
): Promise<ActionResult<FranchiseeDto>> {
  const parsed = franchiseeEditFormSchema.safeParse({
    name: formData.get('name'),
    phone: formData.get('phone'),
    commissionRate: formData.get('commissionRate'),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return actionFailure(firstIssue?.message ?? 'Verifique os campos do formulário.');
  }

  return updateFranchisee(franchiseeId, parsed.data);
}

export async function linkFranchiseeCity(
  franchiseeId: string,
  cityId: string,
): Promise<ActionResult<void>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<{ linked: boolean }>(
    `/v1/franchisees/${franchiseeId}/cities`,
    'POST',
    { cityId },
  );

  if (!result.ok) {
    if (result.payload.reason === FRANCHISEE_CITY_OCCUPIED_REASON) {
      return actionFailure(await buildCityOccupiedMessage(cityId), {
        reason: FRANCHISEE_CITY_OCCUPIED_REASON,
        statusCode: result.status,
      });
    }
    if (result.payload.reason === FRANCHISEE_CITY_INACTIVE_REASON) {
      return actionFailure(CITY_INACTIVE_MESSAGE, {
        reason: FRANCHISEE_CITY_INACTIVE_REASON,
        statusCode: result.status,
      });
    }
    if (result.payload.reason === FRANCHISEE_NOT_FOUND_REASON) {
      return actionFailure('Franqueado não encontrado.', {
        reason: FRANCHISEE_NOT_FOUND_REASON,
        statusCode: result.status,
      });
    }
    return actionFailure('Não foi possível vincular a cidade.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidatePath(FRANCHISEES_PATH);
  revalidatePath(franchiseeEditPath(franchiseeId));
  return { ok: true, data: undefined };
}

export async function unlinkFranchiseeCity(
  franchiseeId: string,
  cityId: string,
): Promise<ActionResult<void>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<void>(
    `/v1/franchisees/${franchiseeId}/cities/${cityId}`,
    'DELETE',
  );

  if (!result.ok) {
    if (result.payload.reason === FRANCHISEE_LAST_CITY_REASON) {
      return actionFailure(
        'O franqueado deve manter ao menos uma cidade vinculada.',
        {
          reason: FRANCHISEE_LAST_CITY_REASON,
          statusCode: result.status,
        },
      );
    }
    if (result.payload.reason === FRANCHISEE_NOT_FOUND_REASON) {
      return actionFailure('Franqueado não encontrado.', {
        reason: FRANCHISEE_NOT_FOUND_REASON,
        statusCode: result.status,
      });
    }
    return actionFailure('Não foi possível remover a cidade.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidatePath(FRANCHISEES_PATH);
  revalidatePath(franchiseeEditPath(franchiseeId));
  return { ok: true, data: undefined };
}

export async function swapFranchiseeCity(
  franchiseeId: string,
  fromCityId: string,
  newCityId: string,
): Promise<ActionResult<void>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<{ swapped: boolean }>(
    `/v1/franchisees/${franchiseeId}/cities/${fromCityId}`,
    'PATCH',
    { newCityId },
  );

  if (!result.ok) {
    if (result.payload.reason === FRANCHISEE_CITY_OCCUPIED_REASON) {
      return actionFailure(await buildCityOccupiedMessage(newCityId), {
        reason: FRANCHISEE_CITY_OCCUPIED_REASON,
        statusCode: result.status,
      });
    }
    if (result.payload.reason === FRANCHISEE_CITY_INACTIVE_REASON) {
      return actionFailure(CITY_INACTIVE_MESSAGE, {
        reason: FRANCHISEE_CITY_INACTIVE_REASON,
        statusCode: result.status,
      });
    }
    if (result.payload.reason === FRANCHISEE_NOT_FOUND_REASON) {
      return actionFailure('Franqueado não encontrado.', {
        reason: FRANCHISEE_NOT_FOUND_REASON,
        statusCode: result.status,
      });
    }
    return actionFailure('Não foi possível trocar a cidade.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidatePath(FRANCHISEES_PATH);
  revalidatePath(franchiseeEditPath(franchiseeId));
  return { ok: true, data: undefined };
}

export const getFranchiseeMe = cache(async (): Promise<FranchiseeMeDto> => {
  await assertFranchisee();
  return apiClient.get<FranchiseeMeDto>('/v1/franchisee/me');
});
