import type { ItemTypeAnalytics } from '~/lib/analytics/events';

import type {
  CheckoutReturnKind,
  CheckoutSessionStatusDto,
  CheckoutSessionStatusValue,
} from './checkout.types';
import type { CheckoutReturnDisplayState } from './checkout-return.helpers';
import { resolveCheckoutReturnDisplayState } from './checkout-return.helpers';

export type CheckoutResultAnalytics =
  | 'processing'
  | 'confirmed'
  | 'canceled'
  | 'expired'
  | 'failed'
  | 'poll_timeout';

export type CheckoutAnalyticsContext = {
  item_type: ItemTypeAnalytics;
  value: number;
};

const CHECKOUT_ANALYTICS_STORAGE_PREFIX = 'checkout_analytics_';

export function mapCheckoutIntentToItemType(
  intent: CheckoutSessionStatusDto['intent'],
): ItemTypeAnalytics {
  switch (intent) {
    case 'MODULE':
      return 'module';
    case 'SERVICE':
      return 'service';
    default:
      return 'base';
  }
}

export function mapDisplayStateToCheckoutResult(
  displayState: CheckoutReturnDisplayState,
): CheckoutResultAnalytics {
  switch (displayState) {
    case 'confirmed':
      return 'confirmed';
    case 'canceled':
      return 'canceled';
    case 'expired':
      return 'expired';
    case 'failed':
      return 'failed';
    case 'poll-timeout':
      return 'poll_timeout';
    default:
      return 'processing';
  }
}

export function resolveInitialCheckoutResult(input: {
  returnKind: CheckoutReturnKind;
  status: CheckoutSessionStatusValue;
}): CheckoutResultAnalytics {
  const displayState = resolveCheckoutReturnDisplayState({
    returnKind: input.returnKind,
    status: input.status,
    pollTimedOut: false,
  });

  return mapDisplayStateToCheckoutResult(displayState);
}

export function persistCheckoutAnalyticsContext(
  sessionId: string,
  context: CheckoutAnalyticsContext,
): void {
  if (typeof window === 'undefined') {
    return;
  }

  sessionStorage.setItem(
    `${CHECKOUT_ANALYTICS_STORAGE_PREFIX}${sessionId}`,
    JSON.stringify(context),
  );
}

export function readCheckoutAnalyticsContext(
  sessionId: string,
): CheckoutAnalyticsContext | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const raw = sessionStorage.getItem(
    `${CHECKOUT_ANALYTICS_STORAGE_PREFIX}${sessionId}`,
  );

  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<CheckoutAnalyticsContext>;

    if (
      typeof parsed.value !== 'number' ||
      (parsed.item_type !== 'base' &&
        parsed.item_type !== 'module' &&
        parsed.item_type !== 'service')
    ) {
      return null;
    }

    return {
      item_type: parsed.item_type,
      value: parsed.value,
    };
  } catch {
    return null;
  }
}

export function clearCheckoutAnalyticsContext(sessionId: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  sessionStorage.removeItem(`${CHECKOUT_ANALYTICS_STORAGE_PREFIX}${sessionId}`);
}
