import type { servicePurchases } from '~/core/database/schema/service-purchases.schema';
import { Money } from '~/modules/billing/domain/money.vo';
import { ServicePurchase } from '~/modules/billing/domain/service-purchase.entity';

type ServicePurchaseRow = typeof servicePurchases.$inferSelect;

export function servicePurchaseToEntity(row: ServicePurchaseRow): ServicePurchase {
  return new ServicePurchase({
    id: row.id,
    establishmentId: row.establishmentId,
    catalogItemId: row.catalogItemId,
    priceCents: Money.fromDecimalBrl(Number(row.price)).toCents(),
    billingType: row.billingType,
    status: row.status,
    asaasPaymentId: row.asaasPaymentId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export function servicePurchaseToRow(servicePurchase: ServicePurchase): {
  id: string;
  establishmentId: string;
  catalogItemId: string;
  price: string;
  billingType: ServicePurchase['billingType'];
  status: ServicePurchase['status'];
  asaasPaymentId: string;
  createdAt: Date;
  updatedAt: Date;
} {
  return {
    id: servicePurchase.id,
    establishmentId: servicePurchase.establishmentId,
    catalogItemId: servicePurchase.catalogItemId,
    price: servicePurchase.price.toString(),
    billingType: servicePurchase.billingType,
    status: servicePurchase.status,
    asaasPaymentId: servicePurchase.asaasPaymentId,
    createdAt: servicePurchase.createdAt,
    updatedAt: servicePurchase.updatedAt,
  };
}
