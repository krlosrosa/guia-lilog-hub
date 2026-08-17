import type {
  AsaasCheckout,
  AsaasPayment,
  AsaasPaymentListItem,
  AsaasSplitView,
  AsaasSubscription,
  CheckoutCallbackInput,
  CheckoutSplitInput,
  CreateCheckoutInput,
  CreatePaymentInput,
  CreateSubscriptionInput,
  EnsureCustomerInput,
  ListCustomerPaymentsQuery,
  ListPaymentsQuery,
  SplitInput,
} from '~/modules/billing/application/gateways/providers/asaas.types';

export const ASAAS_REQUEST_TIMEOUT_MS = 8_000;
/**
 * Maior que o timeout padrão porque a criação da sessão é síncrona no fluxo do
 * dono e o sandbox já devolveu uma chamada em 55s. Ver decisions.md (013).
 */
export const ASAAS_CHECKOUT_REQUEST_TIMEOUT_MS = 25_000;
export const ASAAS_LOG_BODY_MAX_LENGTH = 4_000;
export const ASAAS_CHECKOUT_LINK_PATH = '/checkoutSession/show';
export const ASAAS_PAYMENTS_LIST_LIMIT = 100;
const CHECKOUT_ITEM_QUANTITY = 1;

const SENSITIVE_KEY_PATTERN =
  /^(access_token|authorization|creditCard(Number|Token|Cvv|HolderName|ExpiryMonth|ExpiryYear)?|cvv|ccv|number|holderName|expiryMonth|expiryYear|cpfCnpj|email|phone|mobilePhone|postalCode|address|name)$/i;

export function centsToAsaasDecimal(valueCents: number): number {
  return Number((valueCents / 100).toFixed(2));
}

export function asaasDecimalToCents(value: number | string): number {
  return Math.round(Number(value) * 100);
}

export function buildSplitPayload(
  split: SplitInput[] | undefined,
): Array<{ walletId: string; percentualValue: number }> | undefined {
  if (!split?.length) {
    return undefined;
  }

  return split.map((entry) => ({
    walletId: entry.walletId,
    percentualValue: entry.percentualValue,
  }));
}

export function buildEnsureCustomerPayload(input: EnsureCustomerInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    name: input.name,
    email: input.email,
  };

  if (input.cpfCnpj) {
    payload.cpfCnpj = input.cpfCnpj;
  }

  if (input.externalReference) {
    payload.externalReference = input.externalReference;
  }

  return payload;
}

export function buildCreateSubscriptionPayload(
  input: CreateSubscriptionInput,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    customer: input.customerId,
    billingType: input.billingType,
    value: centsToAsaasDecimal(input.valueCents),
    cycle: 'MONTHLY',
    nextDueDate: input.nextDueDate,
  };

  if (input.description) {
    payload.description = input.description;
  }

  if (input.externalReference) {
    payload.externalReference = input.externalReference;
  }

  const split = buildSplitPayload(input.split);
  if (split) {
    payload.split = split;
  }

  return payload;
}

export function buildCreatePaymentPayload(
  input: CreatePaymentInput,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    customer: input.customerId,
    billingType: input.billingType,
    value: centsToAsaasDecimal(input.valueCents),
    dueDate: input.dueDate,
  };

  if (input.description) {
    payload.description = input.description;
  }

  if (input.externalReference) {
    payload.externalReference = input.externalReference;
  }

  const split = buildSplitPayload(input.split);
  if (split) {
    payload.split = split;
  }

  return payload;
}

export function buildUpdateSplitPayload(
  split: SplitInput[],
): Record<string, unknown> {
  const mappedSplit = buildSplitPayload(split);
  if (!mappedSplit) {
    return {};
  }

  return { split: mappedSplit };
}

/**
 * Builder próprio do checkout: o campo é `percentageValue`, e não o
 * `percentualValue` de `buildSplitPayload` (payment/subscription). Enviar o
 * nome errado retorna 400.
 */
export function buildCheckoutSplitPayload(
  splits: CheckoutSplitInput[] | undefined,
): Array<{ walletId: string; percentageValue: number }> | undefined {
  if (!splits?.length) {
    return undefined;
  }

  return splits.map((entry) => ({
    walletId: entry.walletId,
    percentageValue: entry.percentageValue,
  }));
}

export function buildCheckoutCallbackPayload(
  callback: CheckoutCallbackInput,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    successUrl: callback.successUrl,
    cancelUrl: callback.cancelUrl,
  };

  if (callback.expiredUrl) {
    payload.expiredUrl = callback.expiredUrl;
  }

  return payload;
}

export function buildCreateCheckoutPayload(
  input: CreateCheckoutInput,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    billingTypes: [...input.billingTypes],
    chargeTypes: [...input.chargeTypes],
    minutesToExpire: input.minutesToExpire,
    callback: buildCheckoutCallbackPayload(input.callback),
    items: input.items.map((item) => ({
      name: item.name,
      description: item.description,
      quantity: CHECKOUT_ITEM_QUANTITY,
      value: centsToAsaasDecimal(item.valueCents),
    })),
    // Sem `customer` e sem `customerData`: o Asaas coleta os dados do pagador
    // na página hospedada. `externalReference` carrega o id da nossa sessão e é
    // a âncora secundária de reconciliação.
    externalReference: input.externalReference,
  };

  if (input.subscription) {
    payload.subscription = {
      cycle: input.subscription.cycle,
      nextDueDate: input.subscription.nextDueDate,
    };
  }

  // A chave `splits` é omitida por inteiro sem franqueado: `[]` ou `null`
  // desativa o split no Asaas em silêncio.
  const splits = buildCheckoutSplitPayload(input.splits);
  if (splits) {
    payload.splits = splits;
  }

  return payload;
}

export function mapAsaasSubscriptionResponse(body: Record<string, unknown>): AsaasSubscription {
  return {
    id: String(body.id),
    customerId: String(body.customer),
    billingType: body.billingType as AsaasSubscription['billingType'],
    valueCents: asaasDecimalToCents(body.value as number | string),
    cycle: 'MONTHLY',
    status: body.status as AsaasSubscription['status'],
    nextDueDate: String(body.nextDueDate),
  };
}

export function buildListCustomerPaymentsQueryParams(
  query: ListCustomerPaymentsQuery,
  offset: number,
): Record<string, string> {
  const params: Record<string, string> = {
    customer: query.customerId,
    'paymentDate[ge]': query.paymentDateGe,
    limit: String(ASAAS_PAYMENTS_LIST_LIMIT),
    offset: String(offset),
  };

  if (query.paymentDateLe) {
    params['paymentDate[le]'] = query.paymentDateLe;
  }

  if (query.billingType) {
    params.billingType = query.billingType;
  }

  return params;
}

export function buildListPaymentsQueryParams(
  query: ListPaymentsQuery,
  offset: number,
): Record<string, string> {
  const params: Record<string, string> = {
    limit: String(ASAAS_PAYMENTS_LIST_LIMIT),
    offset: String(offset),
  };

  const dateGeKey =
    query.dateFilter === 'dateCreated' ? 'dateCreated[ge]' : 'paymentDate[ge]';
  const dateLeKey =
    query.dateFilter === 'dateCreated' ? 'dateCreated[le]' : 'paymentDate[le]';

  params[dateGeKey] = query.paymentDateGe;

  if (query.paymentDateLe) {
    params[dateLeKey] = query.paymentDateLe;
  }

  if (query.status) {
    params.status = query.status;
  }

  if (query.billingType) {
    params.billingType = query.billingType;
  }

  return params;
}

function mapAsaasSplitView(entry: Record<string, unknown>): AsaasSplitView {
  const view: AsaasSplitView = {
    walletId: String(entry.walletId),
  };

  if (entry.percentualValue !== undefined && entry.percentualValue !== null) {
    view.percentualValue = Number(entry.percentualValue);
  } else if (entry.percentageValue !== undefined && entry.percentageValue !== null) {
    view.percentualValue = Number(entry.percentageValue);
  }

  if (entry.totalValue !== undefined && entry.totalValue !== null) {
    view.totalValue = Number(entry.totalValue);
  }

  return view;
}

export function mapAsaasPaymentListItem(
  body: Record<string, unknown>,
): AsaasPaymentListItem {
  const splitRaw = body.split;
  const split = Array.isArray(splitRaw)
    ? splitRaw.map((entry) => mapAsaasSplitView(entry as Record<string, unknown>))
    : [];

  return {
    id: String(body.id),
    customerId: String(body.customer),
    subscriptionId: body.subscription ? String(body.subscription) : null,
    checkoutSessionId: body.checkoutSession ? String(body.checkoutSession) : null,
    value: Number(body.value),
    billingType: body.billingType as AsaasPaymentListItem['billingType'],
    status: body.status as AsaasPaymentListItem['status'],
    paymentDate: body.paymentDate ? String(body.paymentDate) : null,
    confirmedDate: body.confirmedDate ? String(body.confirmedDate) : null,
    clientPaymentDate: body.clientPaymentDate
      ? String(body.clientPaymentDate)
      : body.customerPaymentDate
        ? String(body.customerPaymentDate)
        : null,
    split,
  };
}

export function mapAsaasPaymentListResponse(body: Record<string, unknown>): {
  items: AsaasPaymentListItem[];
  hasMore: boolean;
  limit: number;
  offset: number;
} {
  const data = Array.isArray(body.data) ? body.data : [];

  return {
    items: data.map((entry) =>
      mapAsaasPaymentListItem(entry as Record<string, unknown>),
    ),
    hasMore: Boolean(body.hasMore),
    limit: Number(body.limit ?? ASAAS_PAYMENTS_LIST_LIMIT),
    offset: Number(body.offset ?? 0),
  };
}

export function mapAsaasPaymentResponse(body: Record<string, unknown>): AsaasPayment {
  return {
    id: String(body.id),
    customerId: String(body.customer),
    billingType: body.billingType as AsaasPayment['billingType'],
    valueCents: asaasDecimalToCents(body.value as number | string),
    status: body.status as AsaasPayment['status'],
    dueDate: String(body.dueDate),
    invoiceUrl: body.invoiceUrl ? String(body.invoiceUrl) : undefined,
  };
}

export function buildCheckoutFallbackLink(
  checkoutBaseUrl: string,
  checkoutId: string,
): string {
  const base = checkoutBaseUrl.replace(/\/$/, '');

  return `${base}${ASAAS_CHECKOUT_LINK_PATH}/${encodeURIComponent(checkoutId)}`;
}

/**
 * `link` vem preenchido e correto na criação e é persistido como veio;
 * `checkoutBaseUrl` só entra se o campo chegar vazio.
 */
export function mapAsaasCheckoutResponse(
  body: Record<string, unknown>,
  checkoutBaseUrl: string,
): AsaasCheckout {
  const id = String(body.id);
  const link =
    typeof body.link === 'string' && body.link.length > 0
      ? body.link
      : buildCheckoutFallbackLink(checkoutBaseUrl, id);

  return { id, link, status: String(body.status) };
}

export function truncateForLog(value: string, maxLength = ASAAS_LOG_BODY_MAX_LENGTH): string {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength)}…[truncated]`;
}

export function sanitizeLogPayload(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === 'string') {
    return truncateForLog(value);
  }

  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeLogPayload(entry));
  }

  if (typeof value === 'object') {
    const sanitized: Record<string, unknown> = {};

    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        sanitized[key] = '[redacted]';
        continue;
      }

      sanitized[key] = sanitizeLogPayload(entry);
    }

    return sanitized;
  }

  return value;
}

export function serializeForLog(value: unknown): string {
  try {
    return truncateForLog(JSON.stringify(sanitizeLogPayload(value)));
  } catch {
    return '[unserializable payload]';
  }
}
