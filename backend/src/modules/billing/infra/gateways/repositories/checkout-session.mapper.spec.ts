import { describe, expect, it } from 'vitest';

import type { checkoutSessions } from '~/core/database/schema/checkout-sessions.schema';
import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import {
  checkoutSessionToEntity,
  checkoutSessionToRow,
} from '~/modules/billing/infra/gateways/repositories/checkout-session.mapper';

type CheckoutSessionRow = typeof checkoutSessions.$inferSelect;

const FULL_ROW: CheckoutSessionRow = {
  id: '11111111-1111-4111-8111-111111111111',
  ownerId: '22222222-2222-4222-8222-222222222222',
  establishmentId: '33333333-3333-4333-8333-333333333333',
  cityId: '44444444-4444-4444-8444-444444444444',
  intent: 'MODULE',
  catalogItemId: '55555555-5555-4555-8555-555555555555',
  replacesSubscriptionId: null,
  amount: '199.90',
  asaasCustomerId: 'cus_000000000001',
  asaasCheckoutId: 'c31865d6-3b16-4287-b029-557f15c75b9f',
  checkoutUrl:
    'https://sandbox.asaas.com/checkoutSession/show/c31865d6-3b16-4287-b029-557f15c75b9f',
  status: 'PAID',
  splitSnapshot: {
    franchiseeId: '66666666-6666-4666-8666-666666666666',
    walletId: '77777777-7777-4777-8777-777777777777',
    percentageValue: 20,
  },
  asaasSubscriptionId: 'sub_000000000001',
  asaasPaymentId: 'pay_000000000001',
  expiresAt: new Date('2026-08-14T13:00:00.000Z'),
  fulfilledAt: null,
  failureReason: null,
  createdAt: new Date('2026-08-14T12:00:00.000Z'),
  updatedAt: new Date('2026-08-14T12:30:00.000Z'),
  deletedAt: null,
};

describe('checkoutSessionToEntity', () => {
  it('converts the decimal amount into cents', () => {
    const entity = checkoutSessionToEntity(FULL_ROW);

    expect(entity.amount.toCents()).toBe(19_990);
  });

  it('preserves every column of the row', () => {
    const entity = checkoutSessionToEntity(FULL_ROW);

    expect(entity.id).toBe(FULL_ROW.id);
    expect(entity.ownerId).toBe(FULL_ROW.ownerId);
    expect(entity.establishmentId).toBe(FULL_ROW.establishmentId);
    expect(entity.cityId).toBe(FULL_ROW.cityId);
    expect(entity.intent).toBe('MODULE');
    expect(entity.catalogItemId).toBe(FULL_ROW.catalogItemId);
    expect(entity.asaasCustomerId).toBe(FULL_ROW.asaasCustomerId);
    expect(entity.asaasCheckoutId).toBe(FULL_ROW.asaasCheckoutId);
    expect(entity.checkoutUrl).toBe(FULL_ROW.checkoutUrl);
    expect(entity.status).toBe('PAID');
    expect(entity.asaasSubscriptionId).toBe(FULL_ROW.asaasSubscriptionId);
    expect(entity.asaasPaymentId).toBe(FULL_ROW.asaasPaymentId);
    expect(entity.expiresAt).toEqual(FULL_ROW.expiresAt);
    expect(entity.createdAt).toEqual(FULL_ROW.createdAt);
    expect(entity.updatedAt).toEqual(FULL_ROW.updatedAt);
    expect(entity.deletedAt).toBeNull();
  });

  it('reads the split snapshot when the shape is complete', () => {
    const entity = checkoutSessionToEntity(FULL_ROW);

    expect(entity.splitSnapshot).toEqual({
      franchiseeId: '66666666-6666-4666-8666-666666666666',
      walletId: '77777777-7777-4777-8777-777777777777',
      percentageValue: 20,
    });
  });

  it.each([
    { label: 'null', value: null },
    { label: 'a scalar', value: 42 },
    { label: 'a partial object', value: { walletId: 'only-wallet' } },
    {
      label: 'a wrong percentage type',
      value: {
        franchiseeId: 'f',
        walletId: 'w',
        percentageValue: '20',
      },
    },
  ])('reads the split snapshot as null when jsonb holds $label', ({ value }) => {
    const entity = checkoutSessionToEntity({
      ...FULL_ROW,
      splitSnapshot: value,
    });

    expect(entity.splitSnapshot).toBeNull();
  });
});

describe('checkoutSessionToRow', () => {
  it('round-trips every field through the entity', () => {
    const row = checkoutSessionToRow(checkoutSessionToEntity(FULL_ROW));

    expect(row).toEqual(FULL_ROW);
  });

  it('serializes the amount back as a two-decimal string', () => {
    const row = checkoutSessionToRow(checkoutSessionToEntity(FULL_ROW));

    expect(row.amount).toBe('199.90');
  });

  it('keeps optional identifiers null on a freshly opened session', () => {
    const session = CheckoutSession.open({
      ownerId: FULL_ROW.ownerId,
      establishmentId: FULL_ROW.establishmentId,
      cityId: FULL_ROW.cityId,
      intent: 'BASE_SUBSCRIPTION',
      amountCents: 19_990,
      expiresAt: FULL_ROW.expiresAt,
    });

    const row = checkoutSessionToRow(session);

    expect(row.status).toBe('PENDING');
    expect(row.asaasCustomerId).toBeNull();
    expect(row.catalogItemId).toBeNull();
    expect(row.replacesSubscriptionId).toBeNull();
    expect(row.asaasCheckoutId).toBeNull();
    expect(row.checkoutUrl).toBeNull();
    expect(row.splitSnapshot).toBeNull();
    expect(row.fulfilledAt).toBeNull();
    expect(row.failureReason).toBeNull();
  });
});
