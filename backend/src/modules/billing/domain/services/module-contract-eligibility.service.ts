import type { BillingDisplayStatus } from '~/modules/billing/domain/billing-status.types';

const MODULE_CONTRACT_ELIGIBLE_STATUSES: ReadonlySet<BillingDisplayStatus> =
  new Set(['TRIAL', 'ACTIVE', 'GRACE']);

export function canContractModule(status: BillingDisplayStatus): boolean {
  return MODULE_CONTRACT_ELIGIBLE_STATUSES.has(status);
}
