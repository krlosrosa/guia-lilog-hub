import type { PaginatedResult } from '~/common/pagination/pagination';
import type { BillingDisplayStatus } from '~/modules/billing/domain/billing-status.types';

export interface ListFranchiseeClientsQuery {
  cityIds: string[];
  page: number;
  limit: number;
  establishmentId?: string;
}

export interface FranchiseeClientModuleDto {
  subscriptionId: string;
  catalogItemId: string;
  name: string;
}

export interface FranchiseeClientListItemDto {
  establishmentId: string;
  establishmentName: string;
  ownerName: string;
  ownerPhone: string | null;
  billingStatus: BillingDisplayStatus;
  contractedModules: FranchiseeClientModuleDto[];
}

export type PaginatedFranchiseeClientsResult =
  PaginatedResult<FranchiseeClientListItemDto>;
