export interface PaymentAttribution {
  establishmentId: string;
  establishmentName: string;
  cityId: string;
}

export interface ResolveAttributionOptions {
  asaasSubscriptionIdsByPaymentId?: ReadonlyMap<
    string,
    string | null | undefined
  >;
  asaasCheckoutSessionIdsByPaymentId?: ReadonlyMap<
    string,
    string | null | undefined
  >;
}

export abstract class FranchiseeCommissionSourceRepository {
  abstract listScopedCustomers(cityIds: string[]): Promise<string[]>;

  abstract resolveAttribution(
    asaasPaymentIds: string[],
    options?: ResolveAttributionOptions,
  ): Promise<Map<string, PaymentAttribution>>;
}
