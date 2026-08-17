import { mapCheckoutReasonToMessage } from '~/features/owner-billing/checkout-error-messages';
import { BACKEND_UNAVAILABLE_MESSAGE } from '~/features/auth/auth.messages';
import { BACKEND_UNAVAILABLE_REASON } from '~/lib/api-client';

const BASE_SUBSCRIPTION_REQUIRED_REASON = 'BASE_SUBSCRIPTION_REQUIRED';
const MODULE_ALREADY_CONTRACTED_REASON = 'MODULE_ALREADY_CONTRACTED';
const CATALOG_ITEM_NOT_CONTRACTABLE_REASON = 'CATALOG_ITEM_NOT_CONTRACTABLE';

export function mapAddonContractReasonToMessage(
  reason: string | undefined,
  fallback: string,
): string {
  if (reason === BASE_SUBSCRIPTION_REQUIRED_REASON) {
    return 'Assine ou regularize a mensalidade base antes de contratar este item.';
  }

  if (reason === MODULE_ALREADY_CONTRACTED_REASON) {
    return 'Este módulo já está contratado para o estabelecimento selecionado.';
  }

  if (reason === CATALOG_ITEM_NOT_CONTRACTABLE_REASON) {
    return 'Este item não está mais disponível para contratação.';
  }

  if (reason === BACKEND_UNAVAILABLE_REASON) {
    return BACKEND_UNAVAILABLE_MESSAGE;
  }

  return mapCheckoutReasonToMessage(reason, fallback);
}

export const addonsCatalogErrorMessages = {
  listCatalog: 'Não foi possível carregar o catálogo de módulos e serviços.',
  contractModule: 'Não foi possível contratar o módulo selecionado.',
  purchaseService: 'Não foi possível comprar o serviço selecionado.',
  hostedCheckout: 'Não foi possível iniciar o pagamento deste item.',
} as const;
