export type AsaasBillingType = 'CREDIT_CARD' | 'PIX';

export type AsaasChargeType = 'DETACHED' | 'RECURRENT';

export type AsaasSubscriptionCycle = 'MONTHLY';

export type AsaasSubscriptionStatus =
  | 'ACTIVE'
  | 'EXPIRED'
  | 'INACTIVE'
  | 'CANCELED';

export type AsaasPaymentStatus =
  | 'PENDING'
  | 'RECEIVED'
  | 'CONFIRMED'
  | 'OVERDUE'
  | 'REFUNDED'
  | 'CANCELED';

export interface SplitInput {
  walletId: string;
  percentualValue: number;
}

export interface EnsureCustomerInput {
  name: string;
  email: string;
  cpfCnpj?: string;
  externalReference?: string;
}

export interface CreateSubscriptionInput {
  customerId: string;
  billingType: AsaasBillingType;
  valueCents: number;
  nextDueDate: string;
  split?: SplitInput[];
  description?: string;
  externalReference?: string;
}

export interface CreatePaymentInput {
  customerId: string;
  billingType: AsaasBillingType;
  valueCents: number;
  dueDate: string;
  split?: SplitInput[];
  description?: string;
  externalReference?: string;
}

/**
 * O split do checkout usa `percentageValue`; as APIs de payment/subscription
 * usam `percentualValue`. Trocar o nome retorna 400 — por isso o tipo é próprio
 * e não reaproveita `SplitInput`.
 */
export interface CheckoutSplitInput {
  walletId: string;
  percentageValue: number;
}

export interface CheckoutItemInput {
  name: string;
  description: string;
  valueCents: number;
}

export interface CheckoutCallbackInput {
  successUrl: string;
  cancelUrl: string;
  expiredUrl?: string;
}

export interface CheckoutSubscriptionInput {
  cycle: AsaasSubscriptionCycle;
  nextDueDate: string;
}

/**
 * Deliberately carries no payer identification. Neither `customer` nor
 * `customerData` is sent: Asaas collects name, document, phone and address on
 * the hosted page, and partial data is rejected outright (measured — see
 * `test/contracts/asaas/checkout-customer-omission.json`).
 */
export interface CreateCheckoutInput {
  externalReference: string;
  billingTypes: AsaasBillingType[];
  chargeTypes: AsaasChargeType[];
  minutesToExpire: number;
  items: CheckoutItemInput[];
  callback: CheckoutCallbackInput;
  subscription?: CheckoutSubscriptionInput;
  splits?: CheckoutSplitInput[];
}

export interface AsaasSubscription {
  id: string;
  customerId: string;
  billingType: AsaasBillingType;
  valueCents: number;
  cycle: AsaasSubscriptionCycle;
  status: AsaasSubscriptionStatus;
  nextDueDate: string;
}

export interface AsaasPayment {
  id: string;
  customerId: string;
  billingType: AsaasBillingType;
  valueCents: number;
  status: AsaasPaymentStatus;
  dueDate: string;
  invoiceUrl?: string;
}

/**
 * A criação devolve o objeto completo, mas só estes três campos são
 * contratuais para nós: não existe `GET /v3/checkouts/{id}` para reler o resto,
 * e a resposta não traz `expirationDate` (só `minutesToExpire`).
 */
export interface AsaasCheckout {
  id: string;
  link: string;
  status: string;
}

export interface ListCustomerPaymentsQuery {
  customerId: string;
  paymentDateGe: string;
  paymentDateLe?: string;
  billingType?: AsaasBillingType;
}

export interface ListPaymentsQuery {
  paymentDateGe: string;
  paymentDateLe?: string;
  billingType?: AsaasBillingType;
  status?: AsaasPaymentStatus;
  /** CONFIRMED often has null paymentDate — use dateCreated to fetch candidates. */
  dateFilter?: 'paymentDate' | 'dateCreated';
}

export interface AsaasSplitView {
  walletId: string;
  percentualValue?: number;
  totalValue?: number;
}

export interface AsaasPaymentListItem {
  id: string;
  customerId: string;
  subscriptionId: string | null;
  checkoutSessionId: string | null;
  value: number;
  billingType: AsaasBillingType;
  status: AsaasPaymentStatus;
  paymentDate: string | null;
  confirmedDate: string | null;
  clientPaymentDate: string | null;
  split: AsaasSplitView[];
}
