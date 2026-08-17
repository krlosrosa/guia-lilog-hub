import type {
  BillingDisplayStatus,
  EstablishmentBillingOverviewDto,
  OwnerSubscriptionCardData,
} from '~/features/owner-billing/owner-billing.types';
import type { SubscriptionStatusAnalytics } from '~/lib/analytics/events';

export function toAnalyticsSubscriptionStatus(
  status: BillingDisplayStatus,
): SubscriptionStatusAnalytics {
  const map: Record<BillingDisplayStatus, SubscriptionStatusAnalytics> = {
    TRIAL: 'trial',
    ACTIVE: 'active',
    GRACE: 'grace',
    SUSPENDED: 'suspended',
    AWAITING_PRICING: 'awaiting_pricing',
    CANCELED: 'canceled',
  };

  return map[status];
}

export function canShowSubscribeCta(
  overview: EstablishmentBillingOverviewDto,
): boolean {
  return overview.status === 'TRIAL';
}

export function canShowCancelSubscriptionCta(
  overview: EstablishmentBillingOverviewDto,
): boolean {
  return (
    overview.baseSubscriptionId !== null &&
    (overview.status === 'ACTIVE' ||
      overview.status === 'GRACE' ||
      overview.status === 'SUSPENDED')
  );
}

export function canShowResubscribeCta(
  overview: EstablishmentBillingOverviewDto,
): boolean {
  return overview.status === 'CANCELED';
}

export function formatBillingDate(iso: string | null): string | null {
  if (!iso) {
    return null;
  }

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(iso));
}

export function formatPaymentMethodLabel(
  overview: EstablishmentBillingOverviewDto,
): string | null {
  const { paymentMethod } = overview;

  if (paymentMethod.billingType === 'CREDIT_CARD') {
    if (paymentMethod.cardBrand && paymentMethod.cardLast4) {
      return `${paymentMethod.cardBrand} **** ${paymentMethod.cardLast4}`;
    }

    return 'Cartão de crédito';
  }

  if (paymentMethod.billingType === 'PIX') {
    return 'Pix recorrente';
  }

  return null;
}

export function countAttentionSubscriptions(
  cards: OwnerSubscriptionCardData[],
): number {
  return cards.filter((card) =>
    ['TRIAL', 'GRACE', 'SUSPENDED'].includes(card.overview.status),
  ).length;
}

export function countActiveSubscriptions(
  cards: OwnerSubscriptionCardData[],
): number {
  return cards.filter((card) => card.overview.status === 'ACTIVE').length;
}

export type SubscriptionVisualVariant = 'trial' | 'active' | 'attention' | 'neutral';

export function resolveSubscriptionVisualVariant(
  status: BillingDisplayStatus,
): SubscriptionVisualVariant {
  if (status === 'TRIAL') {
    return 'trial';
  }

  if (status === 'ACTIVE') {
    return 'active';
  }

  if (status === 'GRACE' || status === 'SUSPENDED') {
    return 'attention';
  }

  return 'neutral';
}
