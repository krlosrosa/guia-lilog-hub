import type { CatalogItemDto } from '~/features/admin-billing/billing.types';
import type { EstablishmentListItemDto } from '~/features/establishment-owner/establishment.types';
import type { EstablishmentBillingOverviewDto } from '~/features/owner-billing/owner-billing.types';

export type PreContractSummaryDto = {
  price: number;
  billingType: 'CREDIT_CARD' | 'PIX';
  nextCycleDate: string | null;
};

export type AddonCatalogItemState =
  | 'available'
  | 'contracted'
  | 'pending_payment'
  | 'blocked';

export type AddonCatalogItemViewModel = CatalogItemDto & {
  state: AddonCatalogItemState;
  blockReason: string | null;
};

export type AddonsCatalogEstablishmentOption = {
  establishment: EstablishmentListItemDto;
  overview: EstablishmentBillingOverviewDto;
  statusLabel: string;
};

export type AddonsCatalogPageData = {
  establishments: AddonsCatalogEstablishmentOption[];
  catalogItems: CatalogItemDto[];
  cityName: string;
  stateCode: string;
  initialEstablishmentId: string | null;
};

export type ContractModuleResultDto = {
  subscriptionId: string;
  preContract: PreContractSummaryDto;
};

export type PurchaseServiceResultDto = {
  servicePurchaseId: string;
  status: 'PENDING_PAYMENT' | 'PAID' | 'CANCELED';
  preContract: PreContractSummaryDto;
};
