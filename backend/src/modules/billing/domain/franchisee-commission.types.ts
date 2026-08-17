import type { PaginatedResult } from '~/common/pagination/pagination';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';

/** Status de repasse exibido no portal do franqueado (fonte: pagamentos Asaas). */
export type FranchiseeCommissionStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'SETTLED'
  | 'REVERSED';

export interface ListFranchiseeCommissionsQuery {
  franchiseeId: string;
  cityIds: string[];
  page: number;
  limit: number;
  dateFrom?: string;
  dateTo?: string;
  establishmentId?: string;
  billingType?: BillingType;
}

export interface FranchiseeCommissionsSummaryQuery {
  franchiseeId: string;
  cityIds: string[];
  dateFrom?: string;
  dateTo?: string;
  establishmentId?: string;
  billingType?: BillingType;
}

export interface FranchiseeCommissionListItemDto {
  id: string;
  date: string;
  establishmentId: string;
  establishmentName: string;
  billingType: BillingType;
  transactionAmount: number;
  rate: number;
  commissionAmount: number;
  status: FranchiseeCommissionStatus;
}

export interface FranchiseeCommissionsSummaryDto {
  /** Soma de repasses recebidos (RECEIVED) + confirmados (CONFIRMED). */
  commissionedRevenue: number;
  /** Repasse já disponível na carteira Asaas (RECEIVED). */
  receivedRevenue: number;
  /** Repasse confirmado, aguardando liquidação (CONFIRMED). */
  confirmedRevenue: number;
  payingClientsCount: number;
}

export type PaginatedFranchiseeCommissionsResult =
  PaginatedResult<FranchiseeCommissionListItemDto>;
