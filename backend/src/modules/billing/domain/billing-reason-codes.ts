export const CITY_NOT_FOUND_REASON = 'CITY_NOT_FOUND' as const;
export const CATALOG_ITEM_NOT_FOUND_REASON = 'CATALOG_ITEM_NOT_FOUND' as const;
export const CATALOG_ITEM_NOT_CONTRACTABLE_REASON =
  'CATALOG_ITEM_NOT_CONTRACTABLE' as const;
export const CATALOG_ITEM_INVALID_TYPE_REASON =
  'CATALOG_ITEM_INVALID_TYPE' as const;
export const BASE_SUBSCRIPTION_REQUIRED_REASON =
  'BASE_SUBSCRIPTION_REQUIRED' as const;
export const MODULE_ALREADY_CONTRACTED_REASON =
  'MODULE_ALREADY_CONTRACTED' as const;
export const CITY_PRICE_NOT_CONFIGURED_REASON =
  'CITY_PRICE_NOT_CONFIGURED' as const;
export const BASE_SUBSCRIPTION_ALREADY_EXISTS_REASON =
  'BASE_SUBSCRIPTION_ALREADY_EXISTS' as const;
export const SUBSCRIPTION_NOT_FOUND_REASON = 'SUBSCRIPTION_NOT_FOUND' as const;
export const SUBSCRIPTION_FORBIDDEN_REASON = 'SUBSCRIPTION_FORBIDDEN' as const;
export const INVOICE_NOT_FOUND_REASON = 'INVOICE_NOT_FOUND' as const;
export const INVOICE_FORBIDDEN_REASON = 'INVOICE_FORBIDDEN' as const;
export const INVOICE_PIX_UNAVAILABLE_REASON =
  'INVOICE_PIX_UNAVAILABLE' as const;
export const CREDIT_CARD_TOKEN_REQUIRED_REASON =
  'CREDIT_CARD_TOKEN_REQUIRED' as const;
export const REMOTE_IP_REQUIRED_REASON = 'REMOTE_IP_REQUIRED' as const;
export const COMMISSION_NOT_FOUND_REASON = 'COMMISSION_NOT_FOUND' as const;
export const COMMISSION_INVALID_SPLIT_REASON =
  'COMMISSION_INVALID_SPLIT' as const;

export const CHECKOUT_SESSION_NOT_FOUND_REASON =
  'CHECKOUT_SESSION_NOT_FOUND' as const;
export const CHECKOUT_SESSION_FORBIDDEN_REASON =
  'CHECKOUT_SESSION_FORBIDDEN' as const;
export const CHECKOUT_SESSION_ALREADY_OPEN_REASON =
  'CHECKOUT_SESSION_ALREADY_OPEN' as const;
export const CHECKOUT_SESSION_ALREADY_TERMINAL_REASON =
  'CHECKOUT_SESSION_ALREADY_TERMINAL' as const;
export const CHECKOUT_SESSION_INVALID_TRANSITION_REASON =
  'CHECKOUT_SESSION_INVALID_TRANSITION' as const;
/**
 * Stored in `checkout_sessions.failure_reason` when the checkout creation blew
 * up with something that is not an `AsaasProviderError`, so a session is never
 * left orphaned in PENDING.
 */
export const CHECKOUT_SESSION_CREATION_FAILED_REASON =
  'CHECKOUT_SESSION_CREATION_FAILED' as const;
export const SUBSCRIPTION_NEXT_DUE_DATE_UNAVAILABLE_REASON =
  'SUBSCRIPTION_NEXT_DUE_DATE_UNAVAILABLE' as const;

export const ASAAS_CLIENT_ERROR_REASON = 'ASAAS_CLIENT_ERROR' as const;
export const ASAAS_SERVER_ERROR_REASON = 'ASAAS_SERVER_ERROR' as const;
export const ASAAS_NETWORK_ERROR_REASON = 'ASAAS_NETWORK_ERROR' as const;
export const ASAAS_TIMEOUT_REASON = 'ASAAS_TIMEOUT' as const;
export const ASAAS_RESPONSE_INVALID_REASON = 'ASAAS_RESPONSE_INVALID' as const;

export type AsaasFailureReason =
  | typeof ASAAS_CLIENT_ERROR_REASON
  | typeof ASAAS_SERVER_ERROR_REASON
  | typeof ASAAS_NETWORK_ERROR_REASON
  | typeof ASAAS_TIMEOUT_REASON
  | typeof ASAAS_RESPONSE_INVALID_REASON;

/**
 * The intents MODULE and SERVICE need an item; BASE_SUBSCRIPTION does not.
 * The request DTO already enforces it, so this is the belt to the braces that
 * keeps the controller from having to cast the field to satisfy the
 * intent-discriminated input of the use case.
 */
export const CATALOG_ITEM_REQUIRED_REASON = 'CATALOG_ITEM_REQUIRED' as const;

/**
 * Fulfillment de sessão de checkout (task 8.0). Acrescentados ao final: os
 * códigos acima já são contrato de resposta da API e não podem mudar de ordem
 * nem de nome.
 *
 * O evento chegou para uma intenção que ele não materializa — assinatura só
 * nasce de `SUBSCRIPTION_CREATED`, avulso só de `PAYMENT_CREATED`. É caminho
 * normal, não falha.
 */
export const CHECKOUT_FULFILLMENT_TRIGGER_MISMATCH_REASON =
  'CHECKOUT_FULFILLMENT_TRIGGER_MISMATCH' as const;
/** Falta o id do Asaas que o fulfillment precisa gravar (assinatura/cobrança). */
export const CHECKOUT_FULFILLMENT_ANCHOR_MISSING_REASON =
  'CHECKOUT_FULFILLMENT_ANCHOR_MISSING' as const;
/** Intenção sem caminho de fulfillment nesta entrega — ver `PAYMENT_METHOD_CHANGE`. */
export const CHECKOUT_FULFILLMENT_INTENT_UNSUPPORTED_REASON =
  'CHECKOUT_FULFILLMENT_INTENT_UNSUPPORTED' as const;
/**
 * `PAYMENT_*` de assinatura ainda desconhecida com sessão em aberto: é a
 * corrida de ordenação medida no sandbox, resolvida pelo retry da fila.
 */
export const CHECKOUT_FULFILLMENT_PENDING_REASON =
  'CHECKOUT_FULFILLMENT_PENDING' as const;
