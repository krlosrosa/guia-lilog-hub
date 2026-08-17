'use server';

import { revalidatePath } from 'next/cache';

import { listEstablishments } from '~/actions/establishments.actions';
import { getEstablishmentOwnerMe } from '~/actions/establishment-owner.actions';
import { getEstablishmentBillingOverview } from '~/actions/owner-billing.actions';
import type { CityPriceDetailDto } from '~/features/admin-billing/billing.types';
import {
  CHECKOUT_NOT_ALLOWED_REASON,
  CHECKOUT_QUOTE_UNAVAILABLE_REASON,
  checkoutErrorMessages,
  mapCheckoutReasonToMessage,
} from '~/features/owner-billing/checkout-error-messages';
import { buildQuoteFromCityPrice } from '~/features/owner-billing/checkout.helpers';
import type {
  CheckoutPageData,
  CheckoutQuoteDto,
  CheckoutSessionStatusDto,
  HostedCheckoutSessionDto,
} from '~/features/owner-billing/checkout.types';
import { canShowSubscribeCta } from '~/features/owner-billing/owner-billing.helpers';
import {
  InvalidCheckoutRedirectUrlError,
  parseAllowedCheckoutRedirectUrl,
} from '~/features/owner-billing/hosted-checkout.helpers';
import {
  actionFailure,
  DomainActionError,
  type ActionResult,
  runAction,
} from '~/lib/action-result';
import {
  apiClient,
  apiMutateJson,
  apiRaw,
  BackendFetchError,
  readApiErrorPayload,
  type ApiErrorPayload,
} from '~/lib/api-client';
import { assertEstablishmentOwner } from '~/lib/assert-role';
import { getResolvedCityContextId } from '~/lib/city-context';

type CheckoutPreviewResponse = {
  quote: CheckoutQuoteDto;
};

type CityPriceResponse = {
  cityPrice: CityPriceDetailDto & {
    franchise?: {
      franchiseeName: string;
      commissionRate: number;
      walletStatus: 'CONNECTED' | 'PENDING' | 'NONE';
    } | null;
  };
};

type CreateCheckoutSessionResponse = HostedCheckoutSessionDto;

export async function createHostedCheckoutForPaymentMethodChange(input: {
  subscriptionId: string;
}): Promise<ActionResult<HostedCheckoutSessionDto>> {
  return runAction(async () => {
    await assertEstablishmentOwner();

    const result = await apiMutateJson<CreateCheckoutSessionResponse>(
      `/v1/billing/subscriptions/${input.subscriptionId}/checkout-sessions`,
      'POST',
      {},
    );

    if (!result.ok) {
      mapMutationFailure(
        result.payload,
        result.status,
        checkoutErrorMessages.hostedCheckout,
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

    revalidatePath('/assinaturas');

    return result.data;
  });
}

export async function createHostedCheckout(input: {
  establishmentId: string;
}): Promise<ActionResult<HostedCheckoutSessionDto>> {
  return runAction(async () => {
    await assertEstablishmentOwner();

    const overview = await getEstablishmentBillingOverview(input.establishmentId);
    if (!canShowSubscribeCta(overview)) {
      throw new DomainActionError(
        mapCheckoutReasonToMessage(
          CHECKOUT_NOT_ALLOWED_REASON,
          checkoutErrorMessages.hostedCheckout,
        ),
        { reason: CHECKOUT_NOT_ALLOWED_REASON },
      );
    }

    const result = await apiMutateJson<CreateCheckoutSessionResponse>(
      `/v1/billing/establishments/${input.establishmentId}/checkout-sessions`,
      'POST',
      { intent: 'BASE_SUBSCRIPTION' },
    );

    if (!result.ok) {
      mapMutationFailure(
        result.payload,
        result.status,
        checkoutErrorMessages.hostedCheckout,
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

    revalidatePath('/assinaturas');
    revalidatePath('/assinaturas/contratar');

    return result.data;
  });
}

export async function getCheckoutSessionStatus(input: {
  sessionId: string;
}): Promise<ActionResult<CheckoutSessionStatusDto>> {
  return runAction(async () => {
    await assertEstablishmentOwner();

    const response = await apiRaw(
      `/v1/billing/checkout-sessions/${input.sessionId}`,
      { method: 'GET' },
    );

    if (response.status === 404) {
      const payload = await readApiErrorPayload(response);
      const reason =
        extractReason(payload) ?? 'CHECKOUT_SESSION_NOT_FOUND';
      throw new DomainActionError(
        mapCheckoutReasonToMessage(
          reason,
          checkoutErrorMessages.checkoutStatus,
        ),
        { reason, statusCode: 404 },
      );
    }

    if (!response.ok) {
      const payload = await readApiErrorPayload(response);
      mapMutationFailure(
        payload,
        response.status,
        checkoutErrorMessages.checkoutStatus,
      );
    }

    return (await response.json()) as CheckoutSessionStatusDto;
  });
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
): never {
  const reason = extractReason(payload);
  throw new DomainActionError(mapCheckoutReasonToMessage(reason, fallback), {
    reason,
    statusCode: status,
  });
}

async function resolveCheckoutQuote(
  establishmentId: string,
  cityId: string | undefined,
): Promise<CheckoutQuoteDto> {
  try {
    const preview = await apiClient.get<CheckoutPreviewResponse>(
      `/v1/billing/establishments/${establishmentId}/checkout-preview`,
    );
    return preview.quote;
  } catch (error) {
    if (error instanceof Error) {
      const match = error.message.match(/\{[\s\S]*\}/);
      if (match) {
        try {
          const payload = JSON.parse(match[0]) as ApiErrorPayload;
          const reason = extractReason(payload);
          if (reason) {
            throw new DomainActionError(
              mapCheckoutReasonToMessage(reason, checkoutErrorMessages.subscribeCard),
              { reason },
            );
          }
        } catch (parseError) {
          if (parseError instanceof DomainActionError) {
            throw parseError;
          }
        }
      }
    }
  }

  if (cityId) {
    try {
      const response = await apiClient.get<CityPriceResponse>(
        `/v1/billing/cities/${cityId}/price`,
      );
      const quote = buildQuoteFromCityPrice(
        response.cityPrice,
        response.cityPrice.franchise ?? null,
      );
      if (quote) {
        return quote;
      }
    } catch {
      // SUPER_ADMIN-only city price route — expected for establishment owners.
    }
  }

  throw new DomainActionError(
    mapCheckoutReasonToMessage(
      CHECKOUT_QUOTE_UNAVAILABLE_REASON,
      checkoutErrorMessages.subscribeCard,
    ),
    { reason: CHECKOUT_QUOTE_UNAVAILABLE_REASON },
  );
}

export async function prefetchCheckoutPage(
  establishmentId: string,
  city: { cityName: string; stateCode: string },
): Promise<CheckoutPageData | null> {
  await assertEstablishmentOwner();

  const [overview, owner, establishments, cityId] = await Promise.all([
    getEstablishmentBillingOverview(establishmentId),
    getEstablishmentOwnerMe(),
    listEstablishments({ page: 1, limit: 100 }),
    getResolvedCityContextId(),
  ]);

  const establishment = establishments.data.find(
    (item) => item.id === establishmentId,
  );

  if (!establishment || !canShowSubscribeCta(overview)) {
    return null;
  }

  const quote = await resolveCheckoutQuote(establishmentId, cityId);

  return {
    establishment,
    overview,
    owner,
    quote,
    cityName: city.cityName,
    stateCode: city.stateCode,
  };
}

export async function prefetchCheckoutPageSafe(
  establishmentId: string,
  city: { cityName: string; stateCode: string },
): Promise<ActionResult<CheckoutPageData>> {
  try {
    const data = await prefetchCheckoutPage(establishmentId, city);
    if (!data) {
      return actionFailure(
        mapCheckoutReasonToMessage(
          CHECKOUT_NOT_ALLOWED_REASON,
          checkoutErrorMessages.subscribeCard,
        ),
        { reason: CHECKOUT_NOT_ALLOWED_REASON },
      );
    }

    return { ok: true, data };
  } catch (error) {
    if (error instanceof BackendFetchError) {
      return actionFailure(
        mapCheckoutReasonToMessage(
          error.reason,
          checkoutErrorMessages.subscribeCard,
        ),
        { reason: error.reason, statusCode: 503 },
      );
    }

    const reason =
      error instanceof Error ? error.message : CHECKOUT_QUOTE_UNAVAILABLE_REASON;

    return actionFailure(mapCheckoutReasonToMessage(reason, checkoutErrorMessages.subscribeCard), {
      reason,
    });
  }
}
