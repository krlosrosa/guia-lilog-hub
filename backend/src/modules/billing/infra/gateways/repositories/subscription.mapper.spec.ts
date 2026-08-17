import { describe, expect, it } from 'vitest';

import type { subscriptions } from '~/core/database/schema/subscriptions.schema';
import { Subscription } from '~/modules/billing/domain/subscription.entity';
import {
  subscriptionToEntity,
  subscriptionToRow,
} from '~/modules/billing/infra/gateways/repositories/subscription.mapper';

type SubscriptionRow = typeof subscriptions.$inferSelect;

const FULL_ROW: SubscriptionRow = {
  id: '11111111-1111-4111-8111-111111111111',
  establishmentId: '22222222-2222-4222-8222-222222222222',
  kind: 'BASE',
  catalogItemId: null,
  status: 'CANCELED',
  billingType: 'CREDIT_CARD',
  contractedPrice: '99.90',
  nextDueDate: '2026-10-13',
  graceEndsAt: null,
  paidUntil: '2026-10-13',
  asaasSubscriptionId: 'sub_base',
  cardBrand: 'Visa',
  cardLast4: '4242',
  canceledAt: new Date('2026-08-16T12:00:00.000Z'),
  cancellationReason: 'Preço acima do esperado',
  cancellationNotes: 'Valor alto para o retorno.',
  createdAt: new Date('2026-08-01T12:00:00.000Z'),
  updatedAt: new Date('2026-08-16T12:00:00.000Z'),
  deletedAt: null,
};

describe('subscriptionToEntity', () => {
  it('maps cancellation reason and notes from the row', () => {
    const entity = subscriptionToEntity(FULL_ROW);

    expect(entity.cancellationReason).toBe('Preço acima do esperado');
    expect(entity.cancellationNotes).toBe('Valor alto para o retorno.');
  });

  it('reads null cancellation fields when absent on the row', () => {
    const entity = subscriptionToEntity({
      ...FULL_ROW,
      cancellationReason: null,
      cancellationNotes: null,
    });

    expect(entity.cancellationReason).toBeNull();
    expect(entity.cancellationNotes).toBeNull();
  });
});

describe('subscriptionToRow', () => {
  it('round-trips cancellation fields through the entity', () => {
    const entity = subscriptionToEntity(FULL_ROW);
    const row = subscriptionToRow(entity);

    expect(row.cancellationReason).toBe('Preço acima do esperado');
    expect(row.cancellationNotes).toBe('Valor alto para o retorno.');
  });

  it('persists null cancellation fields for subscriptions without churn data', () => {
    const entity = Subscription.createBaseFromCheckout({
      establishmentId: FULL_ROW.establishmentId,
      billingType: 'CREDIT_CARD',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_fresh',
      nextDueDate: new Date('2026-10-13T00:00:00.000Z'),
    });

    const row = subscriptionToRow(entity);

    expect(row.cancellationReason).toBeNull();
    expect(row.cancellationNotes).toBeNull();
  });
});
