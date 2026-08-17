import type { AsaasPaymentStatus } from '~/modules/billing/application/gateways/providers/asaas.types';
import type { FranchiseeCommissionStatus } from '~/modules/billing/domain/franchisee-commission.types';

export function mapAsaasPaymentStatusToCommissionStatus(
  asaasStatus: AsaasPaymentStatus,
): FranchiseeCommissionStatus {
  if (asaasStatus === 'RECEIVED') {
    return 'SETTLED';
  }

  if (asaasStatus === 'CONFIRMED') {
    return 'CONFIRMED';
  }

  return 'PENDING';
}
