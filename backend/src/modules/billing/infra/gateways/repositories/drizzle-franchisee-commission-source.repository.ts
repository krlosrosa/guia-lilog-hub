import { Injectable, Logger } from '@nestjs/common';
import { and, eq, inArray, isNull } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { asaasCustomers } from '~/core/database/schema/asaas-customers.schema';
import { checkoutSessions } from '~/core/database/schema/checkout-sessions.schema';
import { establishmentOwners } from '~/core/database/schema/establishment-owners.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { invoices } from '~/core/database/schema/invoices.schema';
import { subscriptions } from '~/core/database/schema/subscriptions.schema';
import type {
  PaymentAttribution,
  ResolveAttributionOptions,
} from '~/modules/billing/domain/franchisee-commission-source.port';
import { FranchiseeCommissionSourceRepository } from '~/modules/billing/domain/franchisee-commission-source.port';

function isCityFilterDisabled(): boolean {
  return process.env.FRANCHISEE_COMMISSIONS_SKIP_CITY_FILTER === 'true';
}

@Injectable()
export class DrizzleFranchiseeCommissionSourceRepository extends FranchiseeCommissionSourceRepository {
  private readonly logger = new Logger(DrizzleFranchiseeCommissionSourceRepository.name);
  private cityFilterBypassLogged = false;

  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async listScopedCustomers(cityIds: string[]): Promise<string[]> {
    const skipCityFilter = isCityFilterDisabled();

    if (!skipCityFilter && cityIds.length === 0) {
      return [];
    }

    if (skipCityFilter && !this.cityFilterBypassLogged) {
      this.logger.warn(
        'FRANCHISEE_COMMISSIONS_SKIP_CITY_FILTER=true — listando customers Asaas de todas as cidades (somente para teste)',
      );
      this.cityFilterBypassLogged = true;
    }

    const scopeConditions = skipCityFilter
      ? []
      : [inArray(establishments.cityId, cityIds)];

    const customerRows = await this.drizzleService.db
      .selectDistinct({ asaasCustomerId: asaasCustomers.asaasCustomerId })
      .from(asaasCustomers)
      .innerJoin(
        establishments,
        eq(asaasCustomers.ownerId, establishments.ownerId),
      )
      .innerJoin(
        establishmentOwners,
        eq(establishments.ownerId, establishmentOwners.id),
      )
      .where(
        and(
          ...scopeConditions,
          isNull(establishments.deletedAt),
          isNull(establishmentOwners.deletedAt),
        ),
      );

    const checkoutCustomerRows = await this.drizzleService.db
      .selectDistinct({ asaasCustomerId: checkoutSessions.asaasCustomerId })
      .from(checkoutSessions)
      .innerJoin(
        establishments,
        eq(checkoutSessions.establishmentId, establishments.id),
      )
      .where(
        and(
          ...scopeConditions,
          isNull(establishments.deletedAt),
          isNull(checkoutSessions.deletedAt),
        ),
      );

    const customerIds = new Set<string>();

    for (const row of customerRows) {
      customerIds.add(row.asaasCustomerId);
    }

    for (const row of checkoutCustomerRows) {
      if (row.asaasCustomerId) {
        customerIds.add(row.asaasCustomerId);
      }
    }

    return [...customerIds];
  }

  async resolveAttribution(
    asaasPaymentIds: string[],
    options?: ResolveAttributionOptions,
  ): Promise<Map<string, PaymentAttribution>> {
    const asaasSubscriptionIdsByPaymentId =
      options?.asaasSubscriptionIdsByPaymentId;
    const asaasCheckoutSessionIdsByPaymentId =
      options?.asaasCheckoutSessionIdsByPaymentId;
    const result = new Map<string, PaymentAttribution>();

    if (asaasPaymentIds.length === 0) {
      return result;
    }

    const invoiceRows = await this.drizzleService.db
      .select({
        asaasPaymentId: invoices.asaasPaymentId,
        establishmentId: establishments.id,
        establishmentName: establishments.name,
        cityId: invoices.cityId,
      })
      .from(invoices)
      .innerJoin(
        establishments,
        eq(invoices.establishmentId, establishments.id),
      )
      .where(
        and(
          inArray(invoices.asaasPaymentId, asaasPaymentIds),
          isNull(establishments.deletedAt),
        ),
      );

    for (const row of invoiceRows) {
      result.set(row.asaasPaymentId, {
        establishmentId: row.establishmentId,
        establishmentName: row.establishmentName,
        cityId: row.cityId,
      });
    }

    let stillUnresolved = asaasPaymentIds.filter(
      (paymentId) => !result.has(paymentId),
    );

    if (stillUnresolved.length === 0) {
      return result;
    }

    const subscriptionIds = stillUnresolved
      .map(
        (paymentId) => asaasSubscriptionIdsByPaymentId?.get(paymentId) ?? null,
      )
      .filter((subscriptionId): subscriptionId is string =>
        Boolean(subscriptionId),
      );

    if (subscriptionIds.length > 0) {
      const subscriptionRows = await this.drizzleService.db
        .select({
          asaasSubscriptionId: subscriptions.asaasSubscriptionId,
          establishmentId: establishments.id,
          establishmentName: establishments.name,
          cityId: establishments.cityId,
        })
        .from(subscriptions)
        .innerJoin(
          establishments,
          eq(subscriptions.establishmentId, establishments.id),
        )
        .where(
          and(
            inArray(subscriptions.asaasSubscriptionId, subscriptionIds),
            isNull(subscriptions.deletedAt),
            isNull(establishments.deletedAt),
          ),
        );

      const attributionBySubscriptionId = new Map<string, PaymentAttribution>();

      for (const row of subscriptionRows) {
        attributionBySubscriptionId.set(row.asaasSubscriptionId, {
          establishmentId: row.establishmentId,
          establishmentName: row.establishmentName,
          cityId: row.cityId,
        });
      }

      for (const paymentId of stillUnresolved) {
        const subscriptionId =
          asaasSubscriptionIdsByPaymentId?.get(paymentId) ?? null;

        if (!subscriptionId) {
          continue;
        }

        const attribution = attributionBySubscriptionId.get(subscriptionId);

        if (attribution) {
          result.set(paymentId, attribution);
        }
      }
    }

    stillUnresolved = asaasPaymentIds.filter((paymentId) => !result.has(paymentId));

    if (stillUnresolved.length === 0) {
      return result;
    }

    const checkoutSessionIds = stillUnresolved
      .map(
        (paymentId) =>
          asaasCheckoutSessionIdsByPaymentId?.get(paymentId) ?? null,
      )
      .filter((checkoutSessionId): checkoutSessionId is string =>
        Boolean(checkoutSessionId),
      );

    if (checkoutSessionIds.length === 0) {
      return result;
    }

    const checkoutRows = await this.drizzleService.db
      .select({
        asaasCheckoutId: checkoutSessions.asaasCheckoutId,
        establishmentId: establishments.id,
        establishmentName: establishments.name,
        cityId: checkoutSessions.cityId,
      })
      .from(checkoutSessions)
      .innerJoin(
        establishments,
        eq(checkoutSessions.establishmentId, establishments.id),
      )
      .where(
        and(
          inArray(checkoutSessions.asaasCheckoutId, checkoutSessionIds),
          isNull(checkoutSessions.deletedAt),
          isNull(establishments.deletedAt),
        ),
      );

    const attributionByCheckoutId = new Map<string, PaymentAttribution>();

    for (const row of checkoutRows) {
      if (!row.asaasCheckoutId) {
        continue;
      }

      attributionByCheckoutId.set(row.asaasCheckoutId, {
        establishmentId: row.establishmentId,
        establishmentName: row.establishmentName,
        cityId: row.cityId,
      });
    }

    for (const paymentId of stillUnresolved) {
      const checkoutSessionId =
        asaasCheckoutSessionIdsByPaymentId?.get(paymentId) ?? null;

      if (!checkoutSessionId) {
        continue;
      }

      const attribution = attributionByCheckoutId.get(checkoutSessionId);

      if (attribution) {
        result.set(paymentId, attribution);
      }
    }

    return result;
  }
}
