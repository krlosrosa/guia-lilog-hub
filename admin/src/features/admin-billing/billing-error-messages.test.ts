import { describe, expect, it } from 'vitest';

import {
  billingErrorMessages,
  mapBillingReasonToMessage,
} from '~/features/admin-billing/billing-error-messages';
import {
  CATALOG_ITEM_NOT_FOUND_REASON,
  CITY_NOT_FOUND_REASON,
} from '~/features/admin-billing/billing.types';
import { BACKEND_UNAVAILABLE_REASON } from '~/lib/api-client';
import { BACKEND_UNAVAILABLE_MESSAGE } from '~/features/auth/auth.messages';

describe('mapBillingReasonToMessage', () => {
  it('maps CITY_NOT_FOUND to friendly message', () => {
    expect(mapBillingReasonToMessage(CITY_NOT_FOUND_REASON, 'fallback')).toBe(
      billingErrorMessages.cityNotFound,
    );
  });

  it('maps CATALOG_ITEM_NOT_FOUND to friendly message', () => {
    expect(
      mapBillingReasonToMessage(CATALOG_ITEM_NOT_FOUND_REASON, 'fallback'),
    ).toBe(billingErrorMessages.catalogItemNotFound);
  });

  it('maps BACKEND_UNAVAILABLE to shared auth message', () => {
    expect(
      mapBillingReasonToMessage(BACKEND_UNAVAILABLE_REASON, 'fallback'),
    ).toBe(BACKEND_UNAVAILABLE_MESSAGE);
  });

  it('falls back when reason is unknown', () => {
    expect(mapBillingReasonToMessage('UNKNOWN_REASON', 'Erro genérico')).toBe(
      'Erro genérico',
    );
  });

  it('falls back when reason is undefined', () => {
    expect(mapBillingReasonToMessage(undefined, billingErrorMessages.setCityPrice)).toBe(
      billingErrorMessages.setCityPrice,
    );
  });
});
