'use server';

import { revalidatePath } from 'next/cache';

import { actionFailure, type ActionResult } from '~/lib/action-result';
import {
  apiClient,
  apiMutateJson,
  BackendFetchError,
  type ApiErrorPayload,
} from '~/lib/api-client';
import { assertSuperAdmin } from '~/lib/assert-role';
import { listFranchisees } from '~/actions/franchisees.actions';

import {
  billingErrorMessages,
  mapBillingReasonToMessage,
} from '~/features/admin-billing/billing-error-messages';
import type {
  CatalogItemDto,
  CatalogItemType,
  CityFranchiseInfo,
  CityPriceDetailDto,
  FranchiseeWalletPendencyDto,
  ListCatalogItemsParams,
  ListCityPricesParams,
  PaginatedCatalogItems,
  PaginatedCityPrices,
} from '~/features/admin-billing/billing.types';
import {
  CATALOG_ITEM_NOT_FOUND_REASON,
  CITY_NOT_FOUND_REASON,
} from '~/features/admin-billing/billing.types';
import { BACKEND_UNAVAILABLE_MESSAGE } from '~/features/auth/auth.messages';

const PRICING_CATALOG_PATH = '/precificacao-catalogo';

function buildCityPricesQuery(params: ListCityPricesParams): string {
  const searchParams = new URLSearchParams();
  const page = params.page ?? 1;
  const limit = params.limit ?? 100;
  searchParams.set('page', String(page));
  searchParams.set('limit', String(limit));
  if (params.search) {
    searchParams.set('search', params.search);
  }
  if (params.stateCode) {
    searchParams.set('stateCode', params.stateCode);
  }
  return searchParams.toString();
}

function buildCatalogQuery(params: ListCatalogItemsParams): string {
  const searchParams = new URLSearchParams();
  const page = params.page ?? 1;
  const limit = params.limit ?? 100;
  searchParams.set('page', String(page));
  searchParams.set('limit', String(limit));
  if (params.type) {
    searchParams.set('type', params.type);
  }
  if (params.isActive !== undefined) {
    searchParams.set('isActive', String(params.isActive));
  }
  return searchParams.toString();
}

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

function mapMutationFailure(
  payload: ApiErrorPayload,
  status: number,
  fallback: string,
): ActionResult<never> {
  const reason = extractReason(payload);
  return actionFailure(mapBillingReasonToMessage(reason, fallback), {
    reason,
    statusCode: status,
  });
}

function mapFetchFailure(error: unknown, fallback: string): ActionResult<never> {
  if (error instanceof BackendFetchError) {
    return actionFailure(BACKEND_UNAVAILABLE_MESSAGE, {
      reason: error.reason,
      statusCode: 503,
    });
  }

  const message = error instanceof Error ? error.message : fallback;
  return actionFailure(message);
}

export async function listCityPrices(
  params: ListCityPricesParams = {},
): Promise<ActionResult<PaginatedCityPrices>> {
  await assertSuperAdmin();
  try {
    const query = buildCityPricesQuery(params);
    const data = await apiClient.get<PaginatedCityPrices>(
      `/v1/billing/cities/prices?${query}`,
    );
    return { ok: true, data };
  } catch (error) {
    return mapFetchFailure(error, billingErrorMessages.listCityPrices);
  }
}

export async function setCityPrice(
  cityId: string,
  monthlyPrice: number,
): Promise<ActionResult<CityPriceDetailDto>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<{ cityPrice: CityPriceDetailDto }>(
    `/v1/billing/cities/${cityId}/price`,
    'PUT',
    { monthlyPrice },
  );

  if (!result.ok) {
    if (result.status === 404) {
      return actionFailure(
        mapBillingReasonToMessage(
          extractReason(result.payload) ?? CITY_NOT_FOUND_REASON,
          billingErrorMessages.cityNotFound,
        ),
        {
          reason: extractReason(result.payload) ?? CITY_NOT_FOUND_REASON,
          statusCode: 404,
        },
      );
    }

    return mapMutationFailure(
      result.payload,
      result.status,
      billingErrorMessages.setCityPrice,
    );
  }

  revalidatePath(PRICING_CATALOG_PATH);
  return { ok: true, data: result.data.cityPrice };
}

export async function listCatalogItems(
  params: ListCatalogItemsParams = {},
): Promise<ActionResult<PaginatedCatalogItems>> {
  await assertSuperAdmin();
  try {
    const query = buildCatalogQuery(params);
    const data = await apiClient.get<PaginatedCatalogItems>(
      `/v1/billing/catalog?${query}`,
    );
    return { ok: true, data };
  } catch (error) {
    return mapFetchFailure(error, billingErrorMessages.listCatalog);
  }
}

type CreateCatalogItemInput = {
  type: CatalogItemType;
  name: string;
  description?: string | null;
  price: number;
};

export async function createCatalogItem(
  input: CreateCatalogItemInput,
): Promise<ActionResult<CatalogItemDto>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<{ catalogItem: CatalogItemDto }>(
    '/v1/billing/catalog',
    'POST',
    {
      type: input.type,
      name: input.name,
      description: input.description ?? null,
      price: input.price,
    },
  );

  if (!result.ok) {
    return mapMutationFailure(
      result.payload,
      result.status,
      billingErrorMessages.createCatalogItem,
    );
  }

  revalidatePath(PRICING_CATALOG_PATH);
  return { ok: true, data: result.data.catalogItem };
}

type UpdateCatalogItemInput = {
  name?: string;
  description?: string | null;
  price?: number;
  isActive?: boolean;
};

export async function updateCatalogItem(
  id: string,
  input: UpdateCatalogItemInput,
): Promise<ActionResult<CatalogItemDto>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<{ catalogItem: CatalogItemDto }>(
    `/v1/billing/catalog/${id}`,
    'PATCH',
    input,
  );

  if (!result.ok) {
    if (result.status === 404) {
      return actionFailure(
        mapBillingReasonToMessage(
          extractReason(result.payload) ?? CATALOG_ITEM_NOT_FOUND_REASON,
          billingErrorMessages.catalogItemNotFound,
        ),
        {
          reason:
            extractReason(result.payload) ?? CATALOG_ITEM_NOT_FOUND_REASON,
          statusCode: 404,
        },
      );
    }

    return mapMutationFailure(
      result.payload,
      result.status,
      billingErrorMessages.updateCatalogItem,
    );
  }

  revalidatePath(PRICING_CATALOG_PATH);
  return { ok: true, data: result.data.catalogItem };
}

export async function listWalletPendencies(): Promise<
  ActionResult<{ items: FranchiseeWalletPendencyDto[] }>
> {
  await assertSuperAdmin();
  try {
    const data = await apiClient.get<{ items: FranchiseeWalletPendencyDto[] }>(
      '/v1/billing/pendencies/wallets',
    );
    return { ok: true, data };
  } catch (error) {
    return mapFetchFailure(error, billingErrorMessages.listPendencies);
  }
}

export async function buildCityFranchiseMap(
  cityIds: string[],
  pendencies: FranchiseeWalletPendencyDto[],
): Promise<Record<string, CityFranchiseInfo | null>> {
  await assertSuperAdmin();

  const pendingIds = new Set(pendencies.map((item) => item.franchiseeId));
  const entries = await Promise.all(
    cityIds.map(async (cityId) => {
      try {
        const result = await listFranchisees({
          cityId,
          isActive: true,
          limit: 1,
          page: 1,
        });
        const franchisee = result.data[0];
        if (!franchisee) {
          return [cityId, null] as const;
        }

        const info: CityFranchiseInfo = {
          franchiseeId: franchisee.id,
          franchiseeName: franchisee.name,
          commissionRate: franchisee.commissionRate,
          walletStatus: pendingIds.has(franchisee.id) ? 'PENDING' : 'CONNECTED',
        };
        return [cityId, info] as const;
      } catch {
        return [cityId, null] as const;
      }
    }),
  );

  return Object.fromEntries(entries);
}

export async function prefetchPricingCatalogData(): Promise<{
  cityPrices: PaginatedCityPrices | undefined;
  catalog: PaginatedCatalogItems | undefined;
  pendencies: FranchiseeWalletPendencyDto[] | undefined;
  cityFranchiseByCityId: Record<string, CityFranchiseInfo | null> | undefined;
}> {
  const [cityPricesResult, catalogResult, pendenciesResult] = await Promise.all([
    listCityPrices({ limit: 100 }),
    listCatalogItems({ limit: 100 }),
    listWalletPendencies(),
  ]);

  const cityPrices = cityPricesResult.ok ? cityPricesResult.data : undefined;
  const catalog = catalogResult.ok ? catalogResult.data : undefined;
  const pendencies = pendenciesResult.ok
    ? pendenciesResult.data.items
    : undefined;

  let cityFranchiseByCityId: Record<string, CityFranchiseInfo | null> | undefined;
  if (cityPrices) {
    try {
      cityFranchiseByCityId = await buildCityFranchiseMap(
        cityPrices.data.map((row) => row.cityId),
        pendencies ?? [],
      );
    } catch {
      cityFranchiseByCityId = undefined;
    }
  }

  return {
    cityPrices,
    catalog,
    pendencies,
    cityFranchiseByCityId,
  };
}
