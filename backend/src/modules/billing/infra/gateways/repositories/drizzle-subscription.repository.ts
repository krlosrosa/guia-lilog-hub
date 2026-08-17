import { Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull, lt, ne } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { catalogItems } from '~/core/database/schema/catalog-items.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { servicePurchases } from '~/core/database/schema/service-purchases.schema';
import { subscriptions } from '~/core/database/schema/subscriptions.schema';
import { Money } from '~/modules/billing/domain/money.vo';
import type { ServicePurchase } from '~/modules/billing/domain/service-purchase.entity';
import {
  ServicePurchaseRepository,
  SubscriptionRepository,
  type ServicePurchaseRecord,
} from '~/modules/billing/domain/subscription-repository.port';
import type { Subscription } from '~/modules/billing/domain/subscription.entity';
import {
  servicePurchaseToEntity,
  servicePurchaseToRow,
} from '~/modules/billing/infra/gateways/repositories/service-purchase.mapper';
import { subscriptionToEntity, subscriptionToRow } from '~/modules/billing/infra/gateways/repositories/subscription.mapper';

@Injectable()
export class DrizzleSubscriptionRepository extends SubscriptionRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findById(id: string): Promise<Subscription | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.id, id), isNull(subscriptions.deletedAt)))
      .limit(1);

    const row = rows[0];
    return row ? subscriptionToEntity(row) : null;
  }

  async findByAsaasSubscriptionId(
    asaasSubscriptionId: string,
  ): Promise<Subscription | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.asaasSubscriptionId, asaasSubscriptionId),
          isNull(subscriptions.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? subscriptionToEntity(row) : null;
  }

  async save(subscription: Subscription): Promise<void> {
    const existing = await this.findById(subscription.id);
    const rowValues = subscriptionToRow(subscription);

    if (existing) {
      await this.drizzleService.db
        .update(subscriptions)
        .set({
          status: rowValues.status,
          billingType: rowValues.billingType,
          contractedPrice: rowValues.contractedPrice,
          nextDueDate: rowValues.nextDueDate,
          graceEndsAt: rowValues.graceEndsAt,
          paidUntil: rowValues.paidUntil,
          cardBrand: rowValues.cardBrand,
          cardLast4: rowValues.cardLast4,
          canceledAt: rowValues.canceledAt,
          cancellationReason: rowValues.cancellationReason,
          cancellationNotes: rowValues.cancellationNotes,
          updatedAt: rowValues.updatedAt,
        })
        .where(eq(subscriptions.id, subscription.id));
      return;
    }

    await this.drizzleService.db.insert(subscriptions).values(rowValues);
  }

  async findBaseByEstablishmentIds(
    establishmentIds: string[],
  ): Promise<Map<string, Subscription>> {
    if (establishmentIds.length === 0) {
      return new Map();
    }

    const uniqueIds = [...new Set(establishmentIds)];
    const rows = await this.drizzleService.db
      .select()
      .from(subscriptions)
      .where(
        and(
          inArray(subscriptions.establishmentId, uniqueIds),
          eq(subscriptions.kind, 'BASE'),
          isNull(subscriptions.deletedAt),
        ),
      );

    const result = new Map<string, Subscription>();

    for (const row of rows) {
      const entity = subscriptionToEntity(row);
      const existing = result.get(entity.establishmentId);

      if (!existing) {
        result.set(entity.establishmentId, entity);
        continue;
      }

      if (existing.isCanceled() && !entity.isCanceled()) {
        result.set(entity.establishmentId, entity);
        continue;
      }

      if (existing.isCanceled() && entity.isCanceled()) {
        if (entity.createdAt > existing.createdAt) {
          result.set(entity.establishmentId, entity);
        }
      }
    }

    return result;
  }

  async findByEstablishmentId(
    establishmentId: string,
  ): Promise<Subscription[]> {
    const rows = await this.drizzleService.db
      .select()
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.establishmentId, establishmentId),
          isNull(subscriptions.deletedAt),
        ),
      );

    return rows.map((row) => subscriptionToEntity(row));
  }

  async findBillableByCityId(cityId: string): Promise<Subscription[]> {
    const rows = await this.drizzleService.db
      .select({ subscription: subscriptions })
      .from(subscriptions)
      .innerJoin(
        establishments,
        eq(subscriptions.establishmentId, establishments.id),
      )
      .where(
        and(
          eq(establishments.cityId, cityId),
          ne(subscriptions.status, 'CANCELED'),
          isNull(subscriptions.deletedAt),
        ),
      );

    return rows.map((row) => subscriptionToEntity(row.subscription));
  }

  async findBaseInGraceWithExpiredGraceEnd(
    asOfDate: Date,
  ): Promise<Subscription[]> {
    const asOfDateKey = asOfDate.toISOString().slice(0, 10);
    const rows = await this.drizzleService.db
      .select()
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.kind, 'BASE'),
          eq(subscriptions.status, 'GRACE'),
          isNull(subscriptions.deletedAt),
          lt(subscriptions.graceEndsAt, asOfDateKey),
        ),
      );

    return rows.map((row) => subscriptionToEntity(row));
  }
}

@Injectable()
export class DrizzleServicePurchaseRepository extends ServicePurchaseRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findByEstablishmentId(
    establishmentId: string,
  ): Promise<ServicePurchaseRecord[]> {
    const rows = await this.drizzleService.db
      .select({
        id: servicePurchases.id,
        establishmentId: servicePurchases.establishmentId,
        catalogItemId: servicePurchases.catalogItemId,
        catalogItemName: catalogItems.name,
        price: servicePurchases.price,
        billingType: servicePurchases.billingType,
        status: servicePurchases.status,
      })
      .from(servicePurchases)
      .innerJoin(
        catalogItems,
        eq(servicePurchases.catalogItemId, catalogItems.id),
      )
      .where(eq(servicePurchases.establishmentId, establishmentId));

    return rows.map((row) => ({
      id: row.id,
      establishmentId: row.establishmentId,
      catalogItemId: row.catalogItemId,
      catalogItemName: row.catalogItemName,
      priceCents: Money.fromDecimalBrl(Number(row.price)).toCents(),
      billingType: row.billingType,
      status: row.status,
    }));
  }

  async findByAsaasPaymentId(
    asaasPaymentId: string,
  ): Promise<ServicePurchase | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(servicePurchases)
      .where(eq(servicePurchases.asaasPaymentId, asaasPaymentId))
      .limit(1);

    const row = rows[0];
    return row ? servicePurchaseToEntity(row) : null;
  }

  async save(servicePurchase: ServicePurchase): Promise<void> {
    const rowValues = servicePurchaseToRow(servicePurchase);
    const existingRows = await this.drizzleService.db
      .select({ id: servicePurchases.id })
      .from(servicePurchases)
      .where(eq(servicePurchases.id, servicePurchase.id))
      .limit(1);

    if (existingRows.length > 0) {
      await this.drizzleService.db
        .update(servicePurchases)
        .set({
          status: rowValues.status,
          updatedAt: rowValues.updatedAt,
        })
        .where(eq(servicePurchases.id, servicePurchase.id));
      return;
    }

    await this.drizzleService.db.insert(servicePurchases).values(rowValues);
  }
}
