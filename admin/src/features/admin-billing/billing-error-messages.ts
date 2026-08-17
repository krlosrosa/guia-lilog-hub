import {
  CATALOG_ITEM_NOT_FOUND_REASON,
  CITY_NOT_FOUND_REASON,
} from '~/features/admin-billing/billing.types';
import { BACKEND_UNAVAILABLE_REASON } from '~/lib/api-client';
import { BACKEND_UNAVAILABLE_MESSAGE } from '~/features/auth/auth.messages';

const CITY_NOT_FOUND_MESSAGE =
  'Cidade não encontrada. Atualize a página e tente novamente.';
const CATALOG_ITEM_NOT_FOUND_MESSAGE =
  'Item do catálogo não encontrado. Atualize a página e tente novamente.';
const GENERIC_PRICE_MESSAGE =
  'Não foi possível salvar o preço da mensalidade. Tente novamente.';
const GENERIC_CATALOG_CREATE_MESSAGE =
  'Não foi possível criar o item do catálogo. Tente novamente.';
const GENERIC_CATALOG_UPDATE_MESSAGE =
  'Não foi possível atualizar o item do catálogo. Tente novamente.';
const GENERIC_CATALOG_LIST_MESSAGE =
  'Não foi possível carregar o catálogo. Tente novamente.';
const GENERIC_PRICES_LIST_MESSAGE =
  'Não foi possível carregar os preços por cidade. Tente novamente.';
const GENERIC_PENDENCIES_MESSAGE =
  'Não foi possível carregar as pendências de carteira. Tente novamente.';

export function mapBillingReasonToMessage(
  reason: string | undefined,
  fallback: string,
): string {
  if (reason === CITY_NOT_FOUND_REASON) {
    return CITY_NOT_FOUND_MESSAGE;
  }

  if (reason === CATALOG_ITEM_NOT_FOUND_REASON) {
    return CATALOG_ITEM_NOT_FOUND_MESSAGE;
  }

  if (reason === BACKEND_UNAVAILABLE_REASON) {
    return BACKEND_UNAVAILABLE_MESSAGE;
  }

  return fallback;
}

export const billingErrorMessages = {
  cityNotFound: CITY_NOT_FOUND_MESSAGE,
  catalogItemNotFound: CATALOG_ITEM_NOT_FOUND_MESSAGE,
  setCityPrice: GENERIC_PRICE_MESSAGE,
  createCatalogItem: GENERIC_CATALOG_CREATE_MESSAGE,
  updateCatalogItem: GENERIC_CATALOG_UPDATE_MESSAGE,
  listCatalog: GENERIC_CATALOG_LIST_MESSAGE,
  listCityPrices: GENERIC_PRICES_LIST_MESSAGE,
  listPendencies: GENERIC_PENDENCIES_MESSAGE,
} as const;
