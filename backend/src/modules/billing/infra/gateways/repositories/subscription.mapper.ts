import type { subscriptions } from '~/core/database/schema/subscriptions.schema';
import { Money } from '~/modules/billing/domain/money.vo';
import { Subscription } from '~/modules/billing/domain/subscription.entity';

type SubscriptionRow = typeof subscriptions.$inferSelect;

export function subscriptionToEntity(row: SubscriptionRow): Subscription {
  return new Subscription({
    id: row.id,
    establishmentId: row.establishmentId,
    kind: row.kind,
    catalogItemId: row.catalogItemId,
    status: row.status,
    billingType: row.billingType,
    contractedPriceCents: Money.fromDecimalBrl(Number(row.contractedPrice)).toCents(),
    nextDueDate: parseDateOnly(row.nextDueDate),
    graceEndsAt: parseDateOnly(row.graceEndsAt),
    paidUntil: parseDateOnly(row.paidUntil),
    asaasSubscriptionId: row.asaasSubscriptionId,
    cardBrand: row.cardBrand,
    cardLast4: row.cardLast4,
    canceledAt: row.canceledAt,
    cancellationReason: row.cancellationReason,
    cancellationNotes: row.cancellationNotes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  });
}

export function subscriptionToRow(subscription: Subscription): {
  id: string;
  establishmentId: string;
  kind: Subscription['kind'];
  catalogItemId: string | null;
  status: Subscription['status'];
  billingType: Subscription['billingType'];
  contractedPrice: string;
  nextDueDate: string | null;
  graceEndsAt: string | null;
  paidUntil: string | null;
  asaasSubscriptionId: string;
  cardBrand: string | null;
  cardLast4: string | null;
  canceledAt: Date | null;
  cancellationReason: string | null;
  cancellationNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
} {
  return {
    id: subscription.id,
    establishmentId: subscription.establishmentId,
    kind: subscription.kind,
    catalogItemId: subscription.catalogItemId,
    status: subscription.status,
    billingType: subscription.billingType,
    contractedPrice: subscription.contractedPrice.toString(),
    nextDueDate: formatDateOnly(subscription.nextDueDate),
    graceEndsAt: formatDateOnly(subscription.graceEndsAt),
    paidUntil: formatDateOnly(subscription.paidUntil),
    asaasSubscriptionId: subscription.asaasSubscriptionId,
    cardBrand: subscription.cardBrand,
    cardLast4: subscription.cardLast4,
    canceledAt: subscription.canceledAt,
    cancellationReason: subscription.cancellationReason,
    cancellationNotes: subscription.cancellationNotes,
    createdAt: subscription.createdAt,
    updatedAt: subscription.updatedAt,
  };
}

function formatDateOnly(value: Date | null): string | null {
  if (!value) {
    return null;
  }

  return value.toISOString().slice(0, 10);
}

function parseDateOnly(value: string | null): Date | null {
  if (!value) {
    return null;
  }

  return new Date(`${value}T00:00:00.000Z`);
}
