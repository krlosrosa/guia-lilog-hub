'use server';

import { cache } from 'react';
import { revalidatePath } from 'next/cache';

import { listEstablishments } from '~/actions/establishments.actions';
import {
  addonsCatalogErrorMessages,
  mapAddonContractReasonToMessage,
} from '~/features/owner-billing/addons-catalog-error-messages';
import {
  checkoutErrorMessages,
  mapCheckoutReasonToMessage,
} from '~/features/owner-billing/checkout-error-messages';
import {
  cancelSubscriptionErrorMessages,
  mapCancelSubscriptionReasonToMessage,
} from '~/features/owner-billing/cancel-subscription-error-messages';
import type { CancelSubscriptionResultDto } from '~/features/owner-billing/cancel-subscription.types';
import type { HostedCheckoutSessionDto } from '~/features/owner-billing/checkout.types';
import {
  InvalidCheckoutRedirectUrlError,
  parseAllowedCheckoutRedirectUrl,
} from '~/features/owner-billing/hosted-checkout.helpers';
import { buildEstablishmentStatusLabel } from '~/features/owner-billing/addons-catalog.helpers';
import type {
  AddonsCatalogPageData,
} from '~/features/owner-billing/addons-catalog.types';
import type { PaginatedCatalogItems } from '~/features/admin-billing/billing.types';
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
import { assertEstablishmentOwner } from '~/lib/assert-role';

import {
  formatEstablishmentCategoryLabel,
  type EstablishmentListItemDto,
} from '~/features/establishment-owner/establishment.types';
import type {
  EstablishmentBillingOverviewDto,
  OwnerSubscriptionCardData,
} from '~/features/owner-billing/owner-billing.types';
import type {
  InvoiceSortField,
  InvoiceSortOrder,
  InvoiceStatusFilter,
  InvoicesHistoryPageData,
  PaginatedEstablishmentInvoices,
} from '~/features/owner-billing/invoice-history.types';

const ADDONS_CATALOG_PATH = '/assinaturas/catalogo';
const SUBSCRIPTIONS_PATH = '/assinaturas';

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
): never {
  const reason = extractReason(payload);
  throw new DomainActionError(mapAddonContractReasonToMessage(reason, fallback), {
    reason,
    statusCode: status,
  });
}

type BillingOverviewResponse = {
  overview: EstablishmentBillingOverviewDto;
};

function mapEstablishmentCard(
  establishment: EstablishmentListItemDto,
  overview: EstablishmentBillingOverviewDto,
): OwnerSubscriptionCardData {
  return {
    establishmentId: establishment.id,
    establishmentName: establishment.name,
    addressSummary: establishment.addressSummary,
    categoryLabel: formatEstablishmentCategoryLabel(establishment.category),
    isComplete: establishment.isComplete,
    overview,
  };
}

export const getEstablishmentBillingOverview = cache(
  async (establishmentId: string): Promise<EstablishmentBillingOverviewDto> => {
    await assertEstablishmentOwner();
    const response = await apiClient.get<BillingOverviewResponse>(
      `/v1/billing/establishments/${establishmentId}/overview`,
    );
    return response.overview;
  },
);

export async function prefetchOwnerSubscriptions(): Promise<
  OwnerSubscriptionCardData[]
> {
  await assertEstablishmentOwner();

  const establishments = await listEstablishments({ page: 1, limit: 100 });

  const cards = await Promise.all(
    establishments.data.map(async (establishment) => {
      const overview = await getEstablishmentBillingOverview(establishment.id);
      return mapEstablishmentCard(establishment, overview);
    }),
  );

  return cards;
}

export async function listOwnerCatalogItems(): Promise<
  ActionResult<PaginatedCatalogItems>
> {
  await assertEstablishmentOwner();

  try {
    const data = await apiClient.get<PaginatedCatalogItems>(
      '/v1/billing/catalog?isActive=true&limit=100',
    );
    return { ok: true, data };
  } catch (error) {
    if (error instanceof BackendFetchError) {
      return actionFailure(addonsCatalogErrorMessages.listCatalog, {
        statusCode: 503,
      });
    }

    const message =
      error instanceof Error
        ? error.message
        : addonsCatalogErrorMessages.listCatalog;
    return actionFailure(message);
  }
}

export async function prefetchAddonsCatalogPage(
  initialEstablishmentId?: string,
): Promise<AddonsCatalogPageData> {
  await assertEstablishmentOwner();

  const [establishmentsResult, catalogResult, cards] = await Promise.all([
    listEstablishments({ page: 1, limit: 100 }),
    listOwnerCatalogItems(),
    prefetchOwnerSubscriptions(),
  ]);

  const catalogItems = catalogResult.ok ? catalogResult.data.data : [];
  const establishmentOptions = establishmentsResult.data.map((establishment) => {
    const card = cards.find((item) => item.establishmentId === establishment.id);
    const overview =
      card?.overview ??
      ({
        establishmentId: establishment.id,
        status: 'AWAITING_PRICING',
        trialDaysRemaining: null,
        paidUntil: null,
        nextDueDate: null,
        graceEndsAt: null,
        isVitrineEligible: false,
        baseSubscriptionId: null,
        paymentMethod: {
          billingType: null,
          cardBrand: null,
          cardLast4: null,
        },
        activeModules: [],
        servicePurchases: [],
      } satisfies EstablishmentBillingOverviewDto);

    return {
      establishment,
      overview,
      statusLabel: buildEstablishmentStatusLabel(overview),
    };
  });

  const resolvedInitialEstablishmentId =
    initialEstablishmentId &&
    establishmentOptions.some(
      (option) => option.establishment.id === initialEstablishmentId,
    )
      ? initialEstablishmentId
      : (establishmentOptions[0]?.establishment.id ?? null);

  return {
    establishments: establishmentOptions,
    catalogItems,
    cityName: 'sua cidade',
    stateCode: '',
    initialEstablishmentId: resolvedInitialEstablishmentId,
  };
}

export async function createAddonHostedCheckout(input: {
  establishmentId: string;
  intent: 'MODULE' | 'SERVICE';
  catalogItemId: string;
}): Promise<ActionResult<HostedCheckoutSessionDto>> {
  return runAction(async () => {
    await assertEstablishmentOwner();

    const result = await apiMutateJson<HostedCheckoutSessionDto>(
      `/v1/billing/establishments/${input.establishmentId}/checkout-sessions`,
      'POST',
      {
        intent: input.intent,
        catalogItemId: input.catalogItemId,
      },
    );

    if (!result.ok) {
      mapMutationFailure(
        result.payload,
        result.status,
        addonsCatalogErrorMessages.hostedCheckout,
      );
    }

    try {
      parseAllowedCheckoutRedirectUrl(result.data.checkoutUrl);
    } catch (error) {
      if (error instanceof InvalidCheckoutRedirectUrlError) {
        throw new DomainActionError(
          mapCheckoutReasonToMessage(
            error.reason,
            checkoutErrorMessages.hostedCheckout,
          ),
          { reason: error.reason },
        );
      }

      throw error;
    }

    revalidatePath(ADDONS_CATALOG_PATH);
    revalidatePath(SUBSCRIPTIONS_PATH);

    return result.data;
  });
}

export async function cancelEstablishmentSubscription(input: {
  subscriptionId: string;
  reason?: string;
  notes?: string;
}): Promise<ActionResult<CancelSubscriptionResultDto>> {
  return runAction(async () => {
    await assertEstablishmentOwner();

    const result = await apiMutateJson<{ result: CancelSubscriptionResultDto }>(
      `/v1/billing/subscriptions/${input.subscriptionId}`,
      'DELETE',
      {
        reason: input.reason,
        notes: input.notes,
      },
    );

    if (!result.ok) {
      const reason = extractReason(result.payload);
      throw new DomainActionError(
        mapCancelSubscriptionReasonToMessage(
          reason,
          cancelSubscriptionErrorMessages.cancel,
        ),
        { reason, statusCode: result.status },
      );
    }

    revalidatePath(SUBSCRIPTIONS_PATH);

    return result.data.result;
  });
}

export async function listEstablishmentInvoices(input: {
  establishmentId: string;
  page?: number;
  limit?: number;
  status?: InvoiceStatusFilter;
  dueDateFrom?: string;
  dueDateTo?: string;
  sortBy?: InvoiceSortField;
  sortOrder?: InvoiceSortOrder;
}): Promise<PaginatedEstablishmentInvoices> {
  await assertEstablishmentOwner();

  const params = new URLSearchParams();
  params.set('page', String(input.page ?? 1));
  params.set('limit', String(input.limit ?? 20));

  if (input.status) {
    params.set('status', input.status);
  }

  if (input.dueDateFrom) {
    params.set('dueDateFrom', input.dueDateFrom);
  }

  if (input.dueDateTo) {
    params.set('dueDateTo', input.dueDateTo);
  }

  if (input.sortBy) {
    params.set('sortBy', input.sortBy);
  }

  if (input.sortOrder) {
    params.set('sortOrder', input.sortOrder);
  }

  return apiClient.get<PaginatedEstablishmentInvoices>(
    `/v1/billing/establishments/${input.establishmentId}/invoices?${params.toString()}`,
  );
}

export async function prefetchInvoicesHistoryPage(
  initialEstablishmentId?: string,
): Promise<InvoicesHistoryPageData> {
  await assertEstablishmentOwner();

  const establishments = await listEstablishments({ page: 1, limit: 100 });
  const establishmentOptions = establishments.data.map((establishment) => ({
    id: establishment.id,
    name: establishment.name,
  }));

  const resolvedInitialEstablishmentId =
    initialEstablishmentId &&
    establishmentOptions.some(
      (establishment) => establishment.id === initialEstablishmentId,
    )
      ? initialEstablishmentId
      : (establishmentOptions[0]?.id ?? null);

  return {
    establishments: establishmentOptions,
    initialEstablishmentId: resolvedInitialEstablishmentId,
  };
}
