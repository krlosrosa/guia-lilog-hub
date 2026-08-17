'use server';

import { revalidatePath } from 'next/cache';

import {
  actionFailure,
  type ActionResult,
} from '~/lib/action-result';
import { apiClient, apiMutateJson } from '~/lib/api-client';
import { assertFranchisee } from '~/lib/assert-role';

import { mapCityTaxonomyReasonToMessage } from '~/features/taxonomy-city/taxonomy-city-reason-messages';
import {
  TAXONOMY_NOT_FOUND_REASON,
  TAXONOMY_SYNONYM_DUPLICATE_REASON,
} from '~/features/taxonomy/taxonomy.types';
import {
  type CityScopedPaginated,
  type CitySynonymMutationInput,
  type CitySynonymMutationResult,
  type ListCitySynonymsParams,
  type ScopedSynonymDto,
} from '~/features/taxonomy-city/taxonomy-city.types';

const TAXONOMY_BASE = '/v1/franchisee/discovery/taxonomy';
const TAXONOMY_CITY_PATH = '/taxonomia-cidade';

function revalidateCitySynonymPaths(cityId: string) {
  revalidatePath(TAXONOMY_CITY_PATH);
  revalidatePath(`${TAXONOMY_CITY_PATH}/sinonimos`);
  revalidatePath(`${TAXONOMY_CITY_PATH}?cidade=${cityId}`);
}

function buildListQuery(params: ListCitySynonymsParams): string {
  const searchParams = new URLSearchParams();
  searchParams.set('cityId', params.cityId);
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  searchParams.set('page', String(page));
  searchParams.set('limit', String(limit));
  if (params.search) {
    searchParams.set('search', params.search);
  }
  if (params.kind) {
    searchParams.set('kind', params.kind);
  }
  return searchParams.toString();
}

function mapScopedSynonym(row: ScopedSynonymDto): ScopedSynonymDto {
  return {
    ...row,
    createdAt:
      typeof row.createdAt === 'string'
        ? row.createdAt
        : new Date(row.createdAt).toISOString(),
    updatedAt:
      typeof row.updatedAt === 'string'
        ? row.updatedAt
        : new Date(row.updatedAt).toISOString(),
  };
}

export async function listCitySynonyms(
  params: ListCitySynonymsParams,
): Promise<CityScopedPaginated<ScopedSynonymDto>> {
  await assertFranchisee();
  const query = buildListQuery(params);
  const result = await apiClient.get<CityScopedPaginated<ScopedSynonymDto>>(
    `${TAXONOMY_BASE}/synonyms?${query}`,
  );
  return {
    ...result,
    data: result.data.map(mapScopedSynonym),
  };
}

export async function createCitySynonym(
  input: CitySynonymMutationInput,
): Promise<ActionResult<CitySynonymMutationResult>> {
  await assertFranchisee();
  const result = await apiMutateJson<CitySynonymMutationResult>(
    `${TAXONOMY_BASE}/synonyms`,
    'POST',
    input,
  );
  if (!result.ok) {
    if (
      result.status === 409 &&
      result.payload.reason === TAXONOMY_SYNONYM_DUPLICATE_REASON
    ) {
      return actionFailure(
        mapCityTaxonomyReasonToMessage(TAXONOMY_SYNONYM_DUPLICATE_REASON),
        {
          reason: TAXONOMY_SYNONYM_DUPLICATE_REASON,
          statusCode: 409,
        },
      );
    }
    return actionFailure('Não foi possível cadastrar o sinônimo.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateCitySynonymPaths(input.cityId);
  return {
    ok: true,
    data: {
      synonym: mapScopedSynonym(result.data.synonym),
      staleCount: result.data.staleCount,
    },
  };
}

export async function deleteCitySynonym(
  cityId: string,
  id: string,
): Promise<ActionResult<{ staleCount: number }>> {
  await assertFranchisee();
  const result = await apiMutateJson<{ staleCount: number }>(
    `${TAXONOMY_BASE}/synonyms/${id}?cityId=${encodeURIComponent(cityId)}`,
    'DELETE',
    null,
  );
  if (!result.ok) {
    if (
      result.status === 404 &&
      result.payload.reason === TAXONOMY_NOT_FOUND_REASON
    ) {
      return actionFailure(mapCityTaxonomyReasonToMessage(TAXONOMY_NOT_FOUND_REASON), {
        reason: TAXONOMY_NOT_FOUND_REASON,
        statusCode: 404,
      });
    }
    return actionFailure('Não foi possível remover o sinônimo.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateCitySynonymPaths(cityId);
  return { ok: true, data: result.data };
}
