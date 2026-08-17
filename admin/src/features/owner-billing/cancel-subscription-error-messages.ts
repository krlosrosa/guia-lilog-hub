import { BACKEND_UNAVAILABLE_REASON } from '~/lib/api-client';
import { BACKEND_UNAVAILABLE_MESSAGE } from '~/features/auth/auth.messages';

const SUBSCRIPTION_NOT_FOUND_REASON = 'SUBSCRIPTION_NOT_FOUND';
const SUBSCRIPTION_FORBIDDEN_REASON = 'SUBSCRIPTION_FORBIDDEN';
const ASAAS_CLIENT_ERROR_REASON = 'ASAAS_CLIENT_ERROR';
const ASAAS_SERVER_ERROR_REASON = 'ASAAS_SERVER_ERROR';
const ASAAS_NETWORK_ERROR_REASON = 'ASAAS_NETWORK_ERROR';
const ASAAS_TIMEOUT_REASON = 'ASAAS_TIMEOUT';

export function mapCancelSubscriptionReasonToMessage(
  reason: string | undefined,
  fallback: string,
): string {
  if (reason === SUBSCRIPTION_NOT_FOUND_REASON) {
    return 'Não encontramos esta assinatura. Atualize a página e tente novamente.';
  }

  if (reason === SUBSCRIPTION_FORBIDDEN_REASON) {
    return 'Você não tem permissão para cancelar esta assinatura.';
  }

  if (reason === ASAAS_CLIENT_ERROR_REASON) {
    return 'Não foi possível cancelar a assinatura. Verifique os dados e tente novamente.';
  }

  if (
    reason === ASAAS_SERVER_ERROR_REASON ||
    reason === ASAAS_NETWORK_ERROR_REASON ||
    reason === ASAAS_TIMEOUT_REASON
  ) {
    return 'O gateway de pagamento está indisponível. Tente cancelar novamente em instantes.';
  }

  if (reason === BACKEND_UNAVAILABLE_REASON) {
    return BACKEND_UNAVAILABLE_MESSAGE;
  }

  return fallback;
}

export const cancelSubscriptionErrorMessages = {
  cancel: 'Não foi possível cancelar a assinatura. Tente novamente.',
} as const;
