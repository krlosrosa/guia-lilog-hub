import type { EstablishmentListItemDto } from '~/features/establishment-owner/establishment.types';
import type { EstablishmentOwnerMeDto } from '~/features/establishment-owner/establishment-owner.types';
import type { EstablishmentBillingOverviewDto } from '~/features/owner-billing/owner-billing.types';

export type CheckoutSplitPreview = {
  franchiseeName: string;
  cityLabel: string;
  commissionRate: number;
  commissionAmount: number;
};

export type CheckoutQuoteDto = {
  monthlyPrice: number;
  nextCycleDate: string;
  split: CheckoutSplitPreview | null;
};

export type CheckoutPageData = {
  establishment: EstablishmentListItemDto;
  overview: EstablishmentBillingOverviewDto;
  owner: EstablishmentOwnerMeDto;
  quote: CheckoutQuoteDto;
  cityName: string;
  stateCode: string;
};

export type HostedCheckoutSessionDto = {
  sessionId: string;
  checkoutUrl: string;
  expiresAt: string;
};

export type CheckoutSessionStatusValue =
  | 'PENDING'
  | 'PAID'
  | 'FULFILLED'
  | 'CANCELED'
  | 'EXPIRED'
  | 'FAILED';

export type CheckoutSessionStatusDto = {
  sessionId: string;
  intent: 'BASE_SUBSCRIPTION' | 'MODULE' | 'SERVICE' | 'PAYMENT_METHOD_CHANGE';
  status: CheckoutSessionStatusValue;
  checkoutUrl: string | null;
  expiresAt: string;
  billingType: 'CREDIT_CARD' | 'PIX' | null;
  subscriptionId: string | null;
};

export type CheckoutReturnKind = 'sucesso' | 'cancelado' | 'expirado';
