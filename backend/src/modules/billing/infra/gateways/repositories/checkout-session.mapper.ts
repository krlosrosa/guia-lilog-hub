import type { checkoutSessions } from '~/core/database/schema/checkout-sessions.schema';
import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import type { CheckoutSplitSnapshot } from '~/modules/billing/domain/checkout-session.types';
import { Money } from '~/modules/billing/domain/money.vo';

type CheckoutSessionRow = typeof checkoutSessions.$inferSelect;
type CheckoutSessionInsert = typeof checkoutSessions.$inferInsert;

export function checkoutSessionToEntity(
  row: CheckoutSessionRow,
): CheckoutSession {
  return new CheckoutSession({
    id: row.id,
    ownerId: row.ownerId,
    establishmentId: row.establishmentId,
    cityId: row.cityId,
    intent: row.intent,
    catalogItemId: row.catalogItemId,
    replacesSubscriptionId: row.replacesSubscriptionId,
    amountCents: Money.fromDecimalBrl(Number(row.amount)).toCents(),
    asaasCustomerId: row.asaasCustomerId,
    asaasCheckoutId: row.asaasCheckoutId,
    checkoutUrl: row.checkoutUrl,
    status: row.status,
    splitSnapshot: parseSplitSnapshot(row.splitSnapshot),
    asaasSubscriptionId: row.asaasSubscriptionId,
    asaasPaymentId: row.asaasPaymentId,
    expiresAt: row.expiresAt,
    fulfilledAt: row.fulfilledAt,
    failureReason: row.failureReason,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  });
}

export function checkoutSessionToRow(
  session: CheckoutSession,
): CheckoutSessionInsert {
  return {
    id: session.id,
    ownerId: session.ownerId,
    establishmentId: session.establishmentId,
    cityId: session.cityId,
    intent: session.intent,
    catalogItemId: session.catalogItemId,
    replacesSubscriptionId: session.replacesSubscriptionId,
    amount: session.amount.toString(),
    asaasCustomerId: session.asaasCustomerId,
    asaasCheckoutId: session.asaasCheckoutId,
    checkoutUrl: session.checkoutUrl,
    status: session.status,
    splitSnapshot: session.splitSnapshot,
    asaasSubscriptionId: session.asaasSubscriptionId,
    asaasPaymentId: session.asaasPaymentId,
    expiresAt: session.expiresAt,
    fulfilledAt: session.fulfilledAt,
    failureReason: session.failureReason,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    deletedAt: session.deletedAt,
  };
}

/** jsonb arrives as `unknown`; audit-only payload, so a shape check suffices. */
function parseSplitSnapshot(value: unknown): CheckoutSplitSnapshot | null {
  if (value === null || typeof value !== 'object') {
    return null;
  }

  const candidate = value as Partial<CheckoutSplitSnapshot>;

  if (
    typeof candidate.franchiseeId !== 'string' ||
    typeof candidate.walletId !== 'string' ||
    typeof candidate.percentageValue !== 'number'
  ) {
    return null;
  }

  return {
    franchiseeId: candidate.franchiseeId,
    walletId: candidate.walletId,
    percentageValue: candidate.percentageValue,
  };
}
