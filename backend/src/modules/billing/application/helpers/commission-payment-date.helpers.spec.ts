import { describe, expect, it } from 'vitest';

import type { AsaasPaymentListItem } from '~/modules/billing/application/gateways/providers/asaas.types';
import {
  commissionEventDateToIso,
  isDateInInclusiveRange,
  mergePaymentsById,
  resolveCommissionEventDate,
} from '~/modules/billing/application/helpers/commission-payment-date.helpers';

describe('commission-payment-date.helpers', () => {
  it('prefers paymentDate, then confirmedDate, then clientPaymentDate', () => {
    expect(
      resolveCommissionEventDate({
        paymentDate: '2026-08-14',
        confirmedDate: '2026-08-13',
        clientPaymentDate: '2026-08-12',
      }),
    ).toBe('2026-08-14');

    expect(
      resolveCommissionEventDate({
        paymentDate: null,
        confirmedDate: '2026-08-14',
        clientPaymentDate: '2026-08-12',
      }),
    ).toBe('2026-08-14');

    expect(
      resolveCommissionEventDate({
        paymentDate: null,
        confirmedDate: null,
        clientPaymentDate: '2026-08-12',
      }),
    ).toBe('2026-08-12');
  });

  it('merges payments by id without duplicates', () => {
    const payment: AsaasPaymentListItem = {
      id: 'pay_1',
      customerId: 'cus_1',
      subscriptionId: null,
      checkoutSessionId: null,
      value: 10,
      billingType: 'PIX',
      status: 'CONFIRMED',
      paymentDate: null,
      confirmedDate: '2026-08-14',
      clientPaymentDate: null,
      split: [],
    };

    expect(
      mergePaymentsById([payment], [{ ...payment, confirmedDate: '2026-08-15' }]),
    ).toHaveLength(1);
  });

  it('prefers RECEIVED status when merging duplicate payment ids', () => {
    const confirmed: AsaasPaymentListItem = {
      id: 'pay_1',
      customerId: 'cus_1',
      subscriptionId: null,
      checkoutSessionId: null,
      value: 10,
      billingType: 'CREDIT_CARD',
      status: 'CONFIRMED',
      paymentDate: '2026-08-14',
      confirmedDate: '2026-08-14',
      clientPaymentDate: null,
      split: [],
    };
    const received: AsaasPaymentListItem = {
      ...confirmed,
      status: 'RECEIVED',
    };

    const merged = mergePaymentsById([confirmed], [received])[0];
    expect(merged.status).toBe('RECEIVED');
  });

  it('converts event date to ISO at noon UTC', () => {
    expect(commissionEventDateToIso('2026-08-14')).toBe(
      '2026-08-14T12:00:00.000Z',
    );
  });

  it('checks inclusive date range', () => {
    expect(isDateInInclusiveRange('2026-08-14', '2026-08-01', '2026-08-14')).toBe(
      true,
    );
    expect(isDateInInclusiveRange('2026-07-31', '2026-08-01', '2026-08-14')).toBe(
      false,
    );
  });
});
