import type {
  CheckoutReturnKind,
  CheckoutSessionStatusValue,
} from '~/features/owner-billing/checkout.types';

export const CHECKOUT_POLL_INTERVAL_MS = 3_000;
export const CHECKOUT_POLL_TIMEOUT_MS = 180_000;
export const CHECKOUT_CONFIRMED_REDIRECT_MS = 2_500;

export type CheckoutReturnDisplayState =
  | 'processing'
  | 'confirmed'
  | 'canceled'
  | 'expired'
  | 'failed'
  | 'poll-timeout';

const TERMINAL_STATUSES: readonly CheckoutSessionStatusValue[] = [
  'FULFILLED',
  'CANCELED',
  'EXPIRED',
  'FAILED',
];

const PROCESSING_STATUSES: readonly CheckoutSessionStatusValue[] = [
  'PENDING',
  'PAID',
];

export function isTerminalCheckoutStatus(
  status: CheckoutSessionStatusValue,
): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export function isProcessingCheckoutStatus(
  status: CheckoutSessionStatusValue,
): boolean {
  return PROCESSING_STATUSES.includes(status);
}

export function resolveCheckoutReturnDisplayState(input: {
  returnKind: CheckoutReturnKind;
  status: CheckoutSessionStatusValue;
  pollTimedOut: boolean;
}): CheckoutReturnDisplayState {
  if (input.status === 'FULFILLED') {
    return 'confirmed';
  }

  if (input.status === 'CANCELED') {
    return 'canceled';
  }

  if (input.status === 'EXPIRED') {
    return 'expired';
  }

  if (input.status === 'FAILED') {
    return 'failed';
  }

  if (input.returnKind === 'cancelado') {
    return 'canceled';
  }

  if (input.returnKind === 'expirado') {
    return 'expired';
  }

  if (
    input.pollTimedOut &&
    isProcessingCheckoutStatus(input.status)
  ) {
    return 'poll-timeout';
  }

  return 'processing';
}

export function formatCheckoutBillingTypeLabel(
  billingType: 'CREDIT_CARD' | 'PIX' | null,
): string | null {
  if (billingType === 'CREDIT_CARD') {
    return 'Cartão de crédito';
  }

  if (billingType === 'PIX') {
    return 'Pix';
  }

  return null;
}

export function checkoutReturnLiveMessage(
  displayState: CheckoutReturnDisplayState,
): string {
  switch (displayState) {
    case 'processing':
      return 'Pagamento em processamento. Aguarde a confirmação.';
    case 'confirmed':
      return 'Assinatura confirmada e ativa.';
    case 'canceled':
      return 'Pagamento cancelado. Nada foi cobrado.';
    case 'expired':
      return 'Sessão de pagamento expirada. Nada foi cobrado.';
    case 'failed':
      return 'Não foi possível concluir o pagamento.';
    case 'poll-timeout':
      return 'O pagamento ainda está sendo processado. Você pode acompanhar em Minhas Assinaturas.';
    default:
      return '';
  }
}
