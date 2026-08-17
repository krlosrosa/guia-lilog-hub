'use server';

import { revalidatePath } from 'next/cache';

import {
  actionFailure,
  type ActionResult,
} from '~/lib/action-result';
import { apiClient, apiMutateJson } from '~/lib/api-client';
import { assertSuperAdmin } from '~/lib/assert-role';

import { mapTaxonomyReasonToMessage } from '~/features/taxonomy/taxonomy-reason-messages';
import {
  TAXONOMY_NOT_FOUND_REASON,
  TAXONOMY_SYNONYM_DUPLICATE_REASON,
  type ListSynonymsParams,
  type Paginated,
  type SynonymDto,
  type SynonymMutationInput,
  type SynonymMutationResult,
} from '~/features/taxonomy/taxonomy.types';

const TAXONOMY_BASE = '/v1/admin/discovery/taxonomy';
const SYNONYMS_PATH = '/taxonomia/sinonimos';
const TAXONOMY_PATH = '/taxonomia';

function buildListQuery(params: ListSynonymsParams): string {
  const searchParams = new URLSearchParams();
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

function revalidateSynonymPaths() {
  revalidatePath(TAXONOMY_PATH);
  revalidatePath(SYNONYMS_PATH);
}

function mapSynonymFailure(
  reason: string | undefined,
  status: number,
  fallbackMessage: string,
): ActionResult<never> {
  if (reason === TAXONOMY_SYNONYM_DUPLICATE_REASON) {
    return actionFailure(mapTaxonomyReasonToMessage(reason), {
      reason: TAXONOMY_SYNONYM_DUPLICATE_REASON,
      statusCode: 409,
    });
  }

  if (reason === TAXONOMY_NOT_FOUND_REASON) {
    return actionFailure(mapTaxonomyReasonToMessage(reason), {
      reason: TAXONOMY_NOT_FOUND_REASON,
      statusCode: 404,
    });
  }

  return actionFailure(fallbackMessage, {
    reason,
    statusCode: status,
  });
}

export async function listSynonyms(
  params: ListSynonymsParams = {},
): Promise<Paginated<SynonymDto>> {
  await assertSuperAdmin();
  const query = buildListQuery(params);
  return apiClient.get<Paginated<SynonymDto>>(
    `${TAXONOMY_BASE}/synonyms?${query}`,
  );
}

export async function createSynonym(
  input: SynonymMutationInput,
): Promise<ActionResult<SynonymMutationResult>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<SynonymMutationResult>(
    `${TAXONOMY_BASE}/synonyms`,
    'POST',
    input,
  );
  if (!result.ok) {
    if (result.status === 409 || result.status === 404) {
      return mapSynonymFailure(
        result.payload.reason,
        result.status,
        'Não foi possível cadastrar o sinônimo.',
      );
    }
    return actionFailure('Não foi possível cadastrar o sinônimo.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateSynonymPaths();
  return { ok: true, data: result.data };
}

export async function deleteSynonym(
  id: string,
): Promise<ActionResult<{ staleCount: number }>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<{ staleCount: number }>(
    `${TAXONOMY_BASE}/synonyms/${id}`,
    'DELETE',
  );
  if (!result.ok) {
    if (result.status === 404) {
      return mapSynonymFailure(
        result.payload.reason,
        result.status,
        'Não foi possível remover o sinônimo.',
      );
    }
    return actionFailure('Não foi possível remover o sinônimo.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateSynonymPaths();
  return { ok: true, data: result.data ?? { staleCount: 0 } };
}
