/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';

import {
  mapCheckoutIntentToItemType,
  mapDisplayStateToCheckoutResult,
  persistCheckoutAnalyticsContext,
  readCheckoutAnalyticsContext,
  resolveInitialCheckoutResult,
} from './checkout-analytics.helpers';

describe('checkout-analytics.helpers', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('maps checkout intents to item types', () => {
    expect(mapCheckoutIntentToItemType('BASE_SUBSCRIPTION')).toBe('base');
    expect(mapCheckoutIntentToItemType('MODULE')).toBe('module');
    expect(mapCheckoutIntentToItemType('SERVICE')).toBe('service');
    expect(mapCheckoutIntentToItemType('PAYMENT_METHOD_CHANGE')).toBe('base');
  });

  it('maps display states to checkout_result analytics values', () => {
    expect(mapDisplayStateToCheckoutResult('processing')).toBe('processing');
    expect(mapDisplayStateToCheckoutResult('poll-timeout')).toBe('poll_timeout');
    expect(mapDisplayStateToCheckoutResult('confirmed')).toBe('confirmed');
  });

  it('resolves initial checkout_result from return kind and status', () => {
    expect(
      resolveInitialCheckoutResult({
        returnKind: 'cancelado',
        status: 'PENDING',
      }),
    ).toBe('canceled');

    expect(
      resolveInitialCheckoutResult({
        returnKind: 'sucesso',
        status: 'PAID',
      }),
    ).toBe('processing');
  });

  it('persists and reads analytics context by session id', () => {
    persistCheckoutAnalyticsContext('sess-1', {
      item_type: 'base',
      value: 99.9,
    });

    expect(readCheckoutAnalyticsContext('sess-1')).toEqual({
      item_type: 'base',
      value: 99.9,
    });
  });
});
