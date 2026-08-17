import type {
  AsaasCheckout,
  AsaasPayment,
  AsaasPaymentListItem,
  AsaasSubscription,
  CreateCheckoutInput,
  CreatePaymentInput,
  CreateSubscriptionInput,
  EnsureCustomerInput,
  ListCustomerPaymentsQuery,
  ListPaymentsQuery,
  SplitInput,
} from '~/modules/billing/application/gateways/providers/asaas.types';

export abstract class AsaasProvider {
  abstract ensureCustomer(
    input: EnsureCustomerInput,
  ): Promise<{ customerId: string }>;

  abstract createSubscription(
    input: CreateSubscriptionInput,
  ): Promise<AsaasSubscription>;

  abstract updateSubscriptionSplit(
    id: string,
    split: SplitInput[],
  ): Promise<void>;

  abstract cancelSubscription(id: string): Promise<void>;

  abstract getSubscription(id: string): Promise<AsaasSubscription | null>;

  abstract createPayment(input: CreatePaymentInput): Promise<AsaasPayment>;

  abstract updatePaymentSplit(id: string, split: SplitInput[]): Promise<void>;

  abstract createCheckout(input: CreateCheckoutInput): Promise<AsaasCheckout>;

  /**
   * `POST /v3/checkouts/{id}/cancel` — `DELETE` retorna 404. Não há operação de
   * leitura correspondente: `GET /v3/checkouts/{id}` também retorna 404.
   */
  abstract cancelCheckout(checkoutId: string): Promise<void>;

  abstract listCustomerPayments(
    query: ListCustomerPaymentsQuery,
  ): Promise<AsaasPaymentListItem[]>;

  abstract listPayments(
    query: ListPaymentsQuery,
  ): Promise<AsaasPaymentListItem[]>;
}
