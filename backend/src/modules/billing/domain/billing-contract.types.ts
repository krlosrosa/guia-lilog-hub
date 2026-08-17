import type { BillingType } from '~/modules/billing/domain/subscription.entity';

/** RF16 — price, billing type and next cycle before confirmation. */
export interface PreContractSummaryDto {
  price: number;
  billingType: BillingType;
  nextCycleDate: string | null;
}
