import { Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull, lt } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { checkoutSessions } from '~/core/database/schema/checkout-sessions.schema';
import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import type { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import {
  OPEN_CHECKOUT_SESSION_STATUSES,
  type CheckoutIntent,
  type CheckoutSessionStatus,
} from '~/modules/billing/domain/checkout-session.types';
import {
  checkoutSessionToEntity,
  checkoutSessionToRow,
} from '~/modules/billing/infra/gateways/repositories/checkout-session.mapper';

@Injectable()
export class DrizzleCheckoutSessionRepository extends CheckoutSessionRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findById(id: string): Promise<CheckoutSession | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(checkoutSessions)
      .where(
        and(eq(checkoutSessions.id, id), isNull(checkoutSessions.deletedAt)),
      )
      .limit(1);

    const row = rows[0];
    return row ? checkoutSessionToEntity(row) : null;
  }

  async findByAsaasCheckoutId(
    asaasCheckoutId: string,
  ): Promise<CheckoutSession | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(checkoutSessions)
      .where(
        and(
          eq(checkoutSessions.asaasCheckoutId, asaasCheckoutId),
          isNull(checkoutSessions.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? checkoutSessionToEntity(row) : null;
  }

  async findOpenByIntent(criteria: {
    establishmentId: string;
    intent: CheckoutIntent;
    catalogItemId: string | null;
  }): Promise<CheckoutSession | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(checkoutSessions)
      .where(
        and(
          eq(checkoutSessions.establishmentId, criteria.establishmentId),
          eq(checkoutSessions.intent, criteria.intent),
          criteria.catalogItemId === null
            ? isNull(checkoutSessions.catalogItemId)
            : eq(checkoutSessions.catalogItemId, criteria.catalogItemId),
          inArray(checkoutSessions.status, [
            ...OPEN_CHECKOUT_SESSION_STATUSES,
          ]),
          isNull(checkoutSessions.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? checkoutSessionToEntity(row) : null;
  }

  async findByStatusAndExpiredBefore(criteria: {
    status: CheckoutSessionStatus;
    expiresBefore: Date;
  }): Promise<CheckoutSession[]> {
    const rows = await this.drizzleService.db
      .select()
      .from(checkoutSessions)
      .where(
        and(
          eq(checkoutSessions.status, criteria.status),
          lt(checkoutSessions.expiresAt, criteria.expiresBefore),
          isNull(checkoutSessions.deletedAt),
        ),
      );

    return rows.map((row) => checkoutSessionToEntity(row));
  }

  async save(session: CheckoutSession): Promise<void> {
    const rowValues = checkoutSessionToRow(session);
    const existingRows = await this.drizzleService.db
      .select({ id: checkoutSessions.id })
      .from(checkoutSessions)
      .where(eq(checkoutSessions.id, session.id))
      .limit(1);

    if (existingRows.length > 0) {
      await this.drizzleService.db
        .update(checkoutSessions)
        .set({
          asaasCheckoutId: rowValues.asaasCheckoutId,
          checkoutUrl: rowValues.checkoutUrl,
          status: rowValues.status,
          asaasSubscriptionId: rowValues.asaasSubscriptionId,
          asaasPaymentId: rowValues.asaasPaymentId,
          fulfilledAt: rowValues.fulfilledAt,
          failureReason: rowValues.failureReason,
          updatedAt: rowValues.updatedAt,
          deletedAt: rowValues.deletedAt,
        })
        .where(eq(checkoutSessions.id, session.id));
      return;
    }

    await this.drizzleService.db.insert(checkoutSessions).values(rowValues);
  }
}
