import type { SubscriptionStoredStatus } from '~/modules/billing/domain/subscription.entity';

/** Billing status exposed to owners and vitrine eligibility (RF21). */
export type BillingDisplayStatus =
  | SubscriptionStoredStatus
  | 'TRIAL'
  | 'AWAITING_PRICING';

export interface EstablishmentBillingStatusDto {
  establishmentId: string;
  status: BillingDisplayStatus;
  trialDaysRemaining: number | null;
  paidUntil: string | null;
  nextDueDate: string | null;
  graceEndsAt: string | null;
  isVitrineEligible: boolean;
}

export interface EstablishmentBillingOverviewDto {
  establishmentId: string;
  status: BillingDisplayStatus;
  trialDaysRemaining: number | null;
  paidUntil: string | null;
  nextDueDate: string | null;
  graceEndsAt: string | null;
  isVitrineEligible: boolean;
  /** Active base subscription id, when the owner can manage payment method. */
  baseSubscriptionId: string | null;
  paymentMethod: {
    billingType: 'CREDIT_CARD' | 'PIX' | null;
    cardBrand: string | null;
    cardLast4: string | null;
  };
  activeModules: EstablishmentModuleSubscriptionDto[];
  servicePurchases: EstablishmentServicePurchaseDto[];
}

export interface EstablishmentModuleSubscriptionDto {
  subscriptionId: string;
  catalogItemId: string;
  name: string;
  contractedPrice: number;
  nextDueDate: string | null;
  billingType: 'CREDIT_CARD' | 'PIX';
}

export interface EstablishmentServicePurchaseDto {
  id: string;
  catalogItemId: string;
  name: string;
  price: number;
  status: 'PENDING_PAYMENT' | 'PAID' | 'CANCELED';
  billingType: 'CREDIT_CARD' | 'PIX';
}
