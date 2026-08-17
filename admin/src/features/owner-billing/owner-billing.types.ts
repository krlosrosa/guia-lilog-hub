export type BillingDisplayStatus =
  | 'TRIAL'
  | 'ACTIVE'
  | 'GRACE'
  | 'SUSPENDED'
  | 'AWAITING_PRICING'
  | 'CANCELED';

export type EstablishmentBillingOverviewDto = {
  establishmentId: string;
  status: BillingDisplayStatus;
  trialDaysRemaining: number | null;
  paidUntil: string | null;
  nextDueDate: string | null;
  graceEndsAt: string | null;
  isVitrineEligible: boolean;
  baseSubscriptionId: string | null;
  paymentMethod: {
    billingType: 'CREDIT_CARD' | 'PIX' | null;
    cardBrand: string | null;
    cardLast4: string | null;
  };
  activeModules: EstablishmentModuleSubscriptionDto[];
  servicePurchases: EstablishmentServicePurchaseDto[];
};

export type EstablishmentModuleSubscriptionDto = {
  subscriptionId: string;
  catalogItemId: string;
  name: string;
  contractedPrice: number;
  nextDueDate: string | null;
  billingType: 'CREDIT_CARD' | 'PIX';
};

export type EstablishmentServicePurchaseDto = {
  id: string;
  catalogItemId: string;
  name: string;
  price: number;
  status: 'PENDING_PAYMENT' | 'PAID' | 'CANCELED';
  billingType: 'CREDIT_CARD' | 'PIX';
};

export type OwnerSubscriptionCardData = {
  establishmentId: string;
  establishmentName: string;
  addressSummary: string | null;
  categoryLabel: string | null;
  isComplete: boolean;
  overview: EstablishmentBillingOverviewDto;
};
