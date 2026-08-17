'use server';

import { cache } from 'react';
import { revalidatePath } from 'next/cache';

import { getFranchiseeMe } from '~/actions/franchisees.actions';
import {
  FRANCHISEE_WALLET_DUPLICATE_REASON,
  type FranchiseeClientsPageData,
  type FranchiseeCommissionsPageData,
  type FranchiseeCommissionsSummaryDto,
  type FranchiseeCommissionsSummaryParams,
  type FranchiseeWalletDto,
  type ListFranchiseeClientsParams,
  type ListFranchiseeCommissionsParams,
  type PaginatedFranchiseeClients,
  type PaginatedFranchiseeCommissions,
} from '~/features/franchise-billing/franchisee-billing.types';
import { normalizeFranchiseeCommissionsSummary } from '~/features/franchise-billing/franchisee-billing.helpers';
import {
  actionFailure,
  DomainActionError,
  type ActionResult,
  runAction,
} from '~/lib/action-result';
import {
  apiClient,
  apiMutateJson,
  BackendFetchError,
  type ApiErrorPayload,
} from '~/lib/api-client';
import { assertFranchisee } from '~/lib/assert-role';

const COMMISSIONS_PATH = '/comissoes';
const CLIENTS_PATH = '/clientes';

function extractReason(payload: ApiErrorPayload): string | undefined {
  if (typeof payload.reason === 'string') {
    return payload.reason;
  }

  if (
    payload.message &&
    typeof payload.message === 'object' &&
    'reason' in payload.message &&
    typeof payload.message.reason === 'string'
  ) {
    return payload.message.reason;
  }

  return undefined;
}

function mapWalletMutationFailure(
  payload: ApiErrorPayload,
  status: number,
): never {
  const reason = extractReason(payload);

  if (reason === FRANCHISEE_WALLET_DUPLICATE_REASON) {
    throw new DomainActionError(
      'Esta carteira Asaas já está vinculada a outro franqueado.',
      { reason, statusCode: status },
    );
  }

  throw new DomainActionError(
    'Não foi possível atualizar a carteira Asaas. Verifique o identificador e tente novamente.',
    { reason, statusCode: status },
  );
}

function buildCityLabels(
  cities: Array<{ name: string; stateCode: string }>,
): string[] {
  return cities.map((city) => `${city.name}/${city.stateCode}`);
}

export const getFranchiseeWallet = cache(async (): Promise<FranchiseeWalletDto> => {
  await assertFranchisee();
  return apiClient.get<FranchiseeWalletDto>('/v1/franchisee/wallet');
});

export async function listFranchiseeCommissions(
  params: ListFranchiseeCommissionsParams = {},
): Promise<PaginatedFranchiseeCommissions> {
  await assertFranchisee();

  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.dateFrom) searchParams.set('dateFrom', params.dateFrom);
  if (params.dateTo) searchParams.set('dateTo', params.dateTo);
  if (params.establishmentId) {
    searchParams.set('establishmentId', params.establishmentId);
  }
  if (params.billingType) searchParams.set('billingType', params.billingType);

  const query = searchParams.toString();
  const path = query
    ? `/v1/franchisee/commissions?${query}`
    : '/v1/franchisee/commissions';

  return apiClient.get<PaginatedFranchiseeCommissions>(path);
}

export async function getFranchiseeCommissionsSummary(
  params: FranchiseeCommissionsSummaryParams = {},
): Promise<FranchiseeCommissionsSummaryDto> {
  await assertFranchisee();

  const searchParams = new URLSearchParams();
  if (params.dateFrom) searchParams.set('dateFrom', params.dateFrom);
  if (params.dateTo) searchParams.set('dateTo', params.dateTo);
  if (params.establishmentId) {
    searchParams.set('establishmentId', params.establishmentId);
  }
  if (params.billingType) searchParams.set('billingType', params.billingType);

  const query = searchParams.toString();
  const path = query
    ? `/v1/franchisee/commissions/summary?${query}`
    : '/v1/franchisee/commissions/summary';

  return normalizeFranchiseeCommissionsSummary(
    await apiClient.get<FranchiseeCommissionsSummaryDto>(path),
  );
}

export async function listFranchiseeClients(
  params: ListFranchiseeClientsParams = {},
): Promise<PaginatedFranchiseeClients> {
  await assertFranchisee();

  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.establishmentId) {
    searchParams.set('establishmentId', params.establishmentId);
  }

  const query = searchParams.toString();
  const path = query
    ? `/v1/franchisee/clients?${query}`
    : '/v1/franchisee/clients';

  return apiClient.get<PaginatedFranchiseeClients>(path);
}

export async function prefetchFranchiseeCommissionsPage(): Promise<FranchiseeCommissionsPageData> {
  const profile = await getFranchiseeMe();
  const wallet = await getFranchiseeWallet();

  return {
    wallet,
    commissionRate: profile.commissionRate,
    cityLabels: buildCityLabels(profile.cities),
  };
}

export async function prefetchFranchiseeClientsPage(): Promise<FranchiseeClientsPageData> {
  const profile = await getFranchiseeMe();

  return {
    commissionRate: profile.commissionRate,
    cityLabels: buildCityLabels(profile.cities),
  };
}

export async function updateFranchiseeWallet(
  walletId: string | null,
): Promise<ActionResult<FranchiseeWalletDto>> {
  return runAction(async () => {
    await assertFranchisee();

    try {
      const result = await apiMutateJson<FranchiseeWalletDto>(
        '/v1/franchisee/wallet',
        'PUT',
        { walletId },
      );

      if (!result.ok) {
        mapWalletMutationFailure(result.payload, result.status);
      }

      revalidatePath(COMMISSIONS_PATH);
      revalidatePath(CLIENTS_PATH);

      return result.data;
    } catch (error) {
      if (error instanceof BackendFetchError) {
        throw error;
      }

      throw error;
    }
  });
}

export async function linkFranchiseeWallet(
  walletId: string,
): Promise<ActionResult<FranchiseeWalletDto>> {
  return updateFranchiseeWallet(walletId);
}

export async function unlinkFranchiseeWallet(): Promise<ActionResult<FranchiseeWalletDto>> {
  return updateFranchiseeWallet(null);
}

export async function updateFranchiseeWalletAction(
  _prevState: ActionResult<FranchiseeWalletDto> | null,
  formData: FormData,
): Promise<ActionResult<FranchiseeWalletDto>> {
  const walletId = formData.get('walletId');

  if (typeof walletId !== 'string' || walletId.trim().length === 0) {
    return actionFailure('Informe o identificador da carteira Asaas.');
  }

  return linkFranchiseeWallet(walletId.trim());
}
