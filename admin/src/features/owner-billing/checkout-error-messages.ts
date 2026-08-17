import { BACKEND_UNAVAILABLE_REASON } from '~/lib/api-client';
import { BACKEND_UNAVAILABLE_MESSAGE } from '~/features/auth/auth.messages';
import { INVALID_CHECKOUT_REDIRECT_URL_REASON } from '~/features/owner-billing/hosted-checkout.helpers';

export const CHECKOUT_QUOTE_UNAVAILABLE_REASON =
  'CHECKOUT_QUOTE_UNAVAILABLE' as const;
export const CHECKOUT_NOT_ALLOWED_REASON = 'CHECKOUT_NOT_ALLOWED' as const;

const CITY_PRICE_NOT_CONFIGURED_REASON = 'CITY_PRICE_NOT_CONFIGURED';
const BASE_SUBSCRIPTION_ALREADY_EXISTS_REASON =
  'BASE_SUBSCRIPTION_ALREADY_EXISTS';
const CHECKOUT_SESSION_ALREADY_OPEN_REASON = 'CHECKOUT_SESSION_ALREADY_OPEN';
const CHECKOUT_SESSION_CREATION_FAILED_REASON =
  'CHECKOUT_SESSION_CREATION_FAILED';
const CHECKOUT_SESSION_NOT_FOUND_REASON = 'CHECKOUT_SESSION_NOT_FOUND';
const CREDIT_CARD_TOKEN_REQUIRED_REASON = 'CREDIT_CARD_TOKEN_REQUIRED';
const REMOTE_IP_REQUIRED_REASON = 'REMOTE_IP_REQUIRED';
const ASAAS_CLIENT_ERROR_REASON = 'ASAAS_CLIENT_ERROR';
const ASAAS_SERVER_ERROR_REASON = 'ASAAS_SERVER_ERROR';
const ASAAS_NETWORK_ERROR_REASON = 'ASAAS_NETWORK_ERROR';
const ASAAS_TIMEOUT_REASON = 'ASAAS_TIMEOUT';

export function mapCheckoutReasonToMessage(
  reason: string | undefined,
  fallback: string,
): string {
  if (reason === CITY_PRICE_NOT_CONFIGURED_REASON) {
    return 'A mensalidade ainda não está disponível para a sua cidade.';
  }

  if (reason === BASE_SUBSCRIPTION_ALREADY_EXISTS_REASON) {
    return 'Este estabelecimento já possui uma assinatura ativa.';
  }

  if (reason === CHECKOUT_SESSION_ALREADY_OPEN_REASON) {
    return 'Já existe um pagamento em andamento para este plano. Conclua ou aguarde a expiração antes de tentar de novo.';
  }

  if (reason === CHECKOUT_SESSION_CREATION_FAILED_REASON) {
    return 'Não foi possível iniciar o pagamento. Tente novamente em instantes.';
  }

  if (reason === INVALID_CHECKOUT_REDIRECT_URL_REASON) {
    return 'Não foi possível iniciar o pagamento com segurança. Tente novamente ou fale com o suporte.';
  }

  if (reason === CHECKOUT_SESSION_NOT_FOUND_REASON) {
    return 'Não encontramos este pagamento. Verifique o link ou contrate novamente em Minhas Assinaturas.';
  }

  if (reason === CREDIT_CARD_TOKEN_REQUIRED_REASON) {
    return 'Não foi possível validar o cartão. Tente novamente.';
  }

  if (reason === REMOTE_IP_REQUIRED_REASON) {
    return 'Não foi possível concluir o pagamento. Atualize a página e tente novamente.';
  }

  if (reason === ASAAS_CLIENT_ERROR_REASON) {
    return 'Cartão recusado ou dados inválidos. Verifique e tente novamente.';
  }

  if (
    reason === ASAAS_SERVER_ERROR_REASON ||
    reason === ASAAS_NETWORK_ERROR_REASON ||
    reason === ASAAS_TIMEOUT_REASON
  ) {
    return 'O gateway de pagamento está indisponível. Tente novamente em instantes.';
  }

  if (reason === CHECKOUT_QUOTE_UNAVAILABLE_REASON) {
    return 'Não foi possível carregar o resumo da contratação.';
  }

  if (reason === CHECKOUT_NOT_ALLOWED_REASON) {
    return 'Este estabelecimento não está elegível para contratação no momento.';
  }

  if (reason === BACKEND_UNAVAILABLE_REASON) {
    return BACKEND_UNAVAILABLE_MESSAGE;
  }

  return fallback;
}

export const checkoutErrorMessages = {
  subscribeCard: 'Não foi possível carregar o resumo da contratação.',
  hostedCheckout: 'Não foi possível abrir a página de pagamento.',
  checkoutStatus: 'Não foi possível consultar o status do pagamento.',
} as const;
