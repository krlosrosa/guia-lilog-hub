import type { AsaasFailureReason } from '~/modules/billing/domain/billing-reason-codes';
import { AsaasProviderError } from '~/modules/billing/infra/gateways/providers/asaas-http.errors';

export function mapAsaasProviderError(error: unknown): AsaasFailureReason {
  if (error instanceof AsaasProviderError) {
    return error.reason;
  }

  throw error;
}
