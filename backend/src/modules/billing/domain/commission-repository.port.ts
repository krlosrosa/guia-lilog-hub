import type { Commission } from '~/modules/billing/domain/commission.entity';
import type {
  FranchiseeCommissionsSummaryDto,
  FranchiseeCommissionsSummaryQuery,
  ListFranchiseeCommissionsQuery,
  PaginatedFranchiseeCommissionsResult,
} from '~/modules/billing/domain/franchisee-commission.types';

export abstract class CommissionRepository {
  abstract findByInvoiceId(invoiceId: string): Promise<Commission | null>;

  abstract insert(commission: Commission): Promise<void>;

  abstract save(commission: Commission): Promise<void>;

  abstract listByFranchisee(
    query: ListFranchiseeCommissionsQuery,
  ): Promise<PaginatedFranchiseeCommissionsResult>;

  abstract getSummaryByFranchisee(
    query: FranchiseeCommissionsSummaryQuery,
  ): Promise<FranchiseeCommissionsSummaryDto>;
}
