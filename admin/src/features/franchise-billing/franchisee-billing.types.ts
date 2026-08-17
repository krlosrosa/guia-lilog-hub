export type CommissionStatus = 'PENDING' | 'CONFIRMED' | 'SETTLED' | 'REVERSED';

export type BillingType = 'CREDIT_CARD' | 'PIX';

export type BillingDisplayStatus =
  | 'TRIAL'
  | 'AWAITING_PRICING'
  | 'ACTIVE'
  | 'GRACE'
  | 'SUSPENDED'
  | 'CANCELED';

export type FranchiseeCommissionListItemDto = {
  id: string;
  date: string;
  establishmentId: string;
  establishmentName: string;
  billingType: BillingType;
  transactionAmount: number;
  rate: number;
  commissionAmount: number;
  status: CommissionStatus;
};

export type FranchiseeCommissionsSummaryDto = {
  commissionedRevenue: number;
  receivedRevenue: number;
  confirmedRevenue: number;
  payingClientsCount: number;
};

export type PaginatedFranchiseeCommissions = {
  data: FranchiseeCommissionListItemDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type FranchiseeClientModuleDto = {
  subscriptionId: string;
  catalogItemId: string;
  name: string;
};

export type FranchiseeClientListItemDto = {
  establishmentId: string;
  establishmentName: string;
  ownerName: string;
  ownerPhone: string | null;
  billingStatus: BillingDisplayStatus;
  contractedModules: FranchiseeClientModuleDto[];
};

export type PaginatedFranchiseeClients = {
  data: FranchiseeClientListItemDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type FranchiseeWalletDto = {
  walletId: string | null;
  commissionRate: number;
};

export type ListFranchiseeCommissionsParams = {
  page?: number;
  limit?: number;
  dateFrom?: string;
  dateTo?: string;
  establishmentId?: string;
  billingType?: BillingType;
};

export type FranchiseeCommissionsSummaryParams = {
  dateFrom?: string;
  dateTo?: string;
  establishmentId?: string;
  billingType?: BillingType;
};

export type ListFranchiseeClientsParams = {
  page?: number;
  limit?: number;
  establishmentId?: string;
};

export type CommissionSortField =
  | 'date'
  | 'establishmentName'
  | 'transactionAmount'
  | 'commissionAmount'
  | 'status';

export type CommissionSortOrder = 'asc' | 'desc';

export type CommissionSortState = {
  sortBy: CommissionSortField;
  sortOrder: CommissionSortOrder;
};

export type ClientSortField =
  | 'establishmentName'
  | 'ownerName'
  | 'billingStatus';

export type ClientSortState = {
  sortBy: ClientSortField;
  sortOrder: CommissionSortOrder;
};

export type ClientStatusFilter = 'ALL' | BillingDisplayStatus;

export type FranchiseeCommissionsPageData = {
  wallet: FranchiseeWalletDto;
  commissionRate: number;
  cityLabels: string[];
};

export type FranchiseeClientsPageData = {
  commissionRate: number;
  cityLabels: string[];
};

export const FRANCHISEE_WALLET_DUPLICATE_REASON =
  'FRANCHISEE_WALLET_DUPLICATE' as const;
