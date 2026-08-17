import type { ServicePurchase } from '~/modules/billing/domain/service-purchase.entity';
import type { Subscription } from '~/modules/billing/domain/subscription.entity';

export interface ServicePurchaseRecord {
  id: string;
  establishmentId: string;
  catalogItemId: string;
  catalogItemName: string;
  priceCents: number;
  billingType: 'CREDIT_CARD' | 'PIX';
  status: 'PENDING_PAYMENT' | 'PAID' | 'CANCELED';
}

export abstract class SubscriptionRepository {
  abstract findById(id: string): Promise<Subscription | null>;

  abstract findByAsaasSubscriptionId(
    asaasSubscriptionId: string,
  ): Promise<Subscription | null>;

  abstract findBaseByEstablishmentIds(
    establishmentIds: string[],
  ): Promise<Map<string, Subscription>>;

  abstract findByEstablishmentId(
    establishmentId: string,
  ): Promise<Subscription[]>;

  abstract findBillableByCityId(cityId: string): Promise<Subscription[]>;

  abstract findBaseInGraceWithExpiredGraceEnd(
    asOfDate: Date,
  ): Promise<Subscription[]>;

  abstract save(subscription: Subscription): Promise<void>;
}

export abstract class ServicePurchaseRepository {
  abstract findByEstablishmentId(
    establishmentId: string,
  ): Promise<ServicePurchaseRecord[]>;

  abstract findByAsaasPaymentId(
    asaasPaymentId: string,
  ): Promise<ServicePurchase | null>;

  abstract save(servicePurchase: ServicePurchase): Promise<void>;
}
