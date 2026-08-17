import { Injectable } from '@nestjs/common';
import {
  and,
  desc,
  eq,
  gte,
  inArray,
  lte,
  ne,
  sql,
  type SQL,
} from 'drizzle-orm';

import {
  buildPaginatedResult,
  calculateSkip,
} from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { commissions } from '~/core/database/schema/commissions.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { invoices } from '~/core/database/schema/invoices.schema';
import { CommissionRepository } from '~/modules/billing/domain/commission-repository.port';
import { Commission } from '~/modules/billing/domain/commission.entity';
import type {
  FranchiseeCommissionsSummaryDto,
  FranchiseeCommissionsSummaryQuery,
  ListFranchiseeCommissionsQuery,
  PaginatedFranchiseeCommissionsResult,
} from '~/modules/billing/domain/franchisee-commission.types';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';
import {
  commissionToEntity,
  commissionToRow,
} from '~/modules/billing/infra/gateways/repositories/commission.mapper';

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: string }).code === '23505'
  );
}

@Injectable()
export class DrizzleCommissionRepository extends CommissionRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findByInvoiceId(invoiceId: string): Promise<Commission | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(commissions)
      .where(eq(commissions.invoiceId, invoiceId))
      .limit(1);

    const row = rows[0];
    return row ? commissionToEntity(row) : null;
  }

  async insert(commission: Commission): Promise<void> {
    try {
      await this.drizzleService.db
        .insert(commissions)
        .values(commissionToRow(commission));
    } catch (error) {
      if (isUniqueViolation(error)) {
        return;
      }

      throw error;
    }
  }

  async save(commission: Commission): Promise<void> {
    await this.drizzleService.db
      .update(commissions)
      .set({
        status: commission.status,
        updatedAt: commission.updatedAt,
      })
      .where(eq(commissions.id, commission.id));
  }

  async listByFranchisee(
    query: ListFranchiseeCommissionsQuery,
  ): Promise<PaginatedFranchiseeCommissionsResult> {
    const conditions = this.buildFilterConditions(query);
    const whereClause = and(...conditions);
    const skip = calculateSkip(query.page, query.limit);

    const [countRows, rows] = await Promise.all([
      this.drizzleService.db
        .select({ total: sql<number>`count(*)::int` })
        .from(commissions)
        .innerJoin(invoices, eq(commissions.invoiceId, invoices.id))
        .where(whereClause),
      this.drizzleService.db
        .select({
          id: commissions.id,
          createdAt: commissions.createdAt,
          establishmentId: commissions.establishmentId,
          establishmentName: establishments.name,
          billingType: invoices.billingType,
          baseAmount: commissions.baseAmount,
          rate: commissions.rate,
          amount: commissions.amount,
          status: commissions.status,
        })
        .from(commissions)
        .innerJoin(invoices, eq(commissions.invoiceId, invoices.id))
        .innerJoin(
          establishments,
          eq(commissions.establishmentId, establishments.id),
        )
        .where(whereClause)
        .orderBy(desc(commissions.createdAt))
        .limit(query.limit)
        .offset(skip),
    ]);

    const total = countRows[0]?.total ?? 0;

    return buildPaginatedResult(
      rows.map((row) => ({
        id: row.id,
        date: row.createdAt.toISOString(),
        establishmentId: row.establishmentId,
        establishmentName: row.establishmentName,
        billingType: row.billingType as BillingType,
        transactionAmount: Number(row.baseAmount),
        rate: Number(row.rate),
        commissionAmount: Number(row.amount),
        status: row.status,
      })),
      total,
      query.page,
      query.limit,
    );
  }

  async getSummaryByFranchisee(
    query: FranchiseeCommissionsSummaryQuery,
  ): Promise<FranchiseeCommissionsSummaryDto> {
    const conditions = this.buildFilterConditions(query);
    const whereClause = and(...conditions, ne(commissions.status, 'REVERSED'));

    const rows = await this.drizzleService.db
      .select({
        commissionedRevenue: sql<string>`coalesce(sum(${commissions.amount}), 0)`,
        payingClientsCount: sql<number>`count(distinct ${commissions.establishmentId})::int`,
      })
      .from(commissions)
      .innerJoin(invoices, eq(commissions.invoiceId, invoices.id))
      .where(whereClause);

    const summary = rows[0];

    return {
      commissionedRevenue: Number(summary?.commissionedRevenue ?? 0),
      receivedRevenue: Number(summary?.commissionedRevenue ?? 0),
      confirmedRevenue: 0,
      payingClientsCount: summary?.payingClientsCount ?? 0,
    };
  }

  private buildFilterConditions(
    query: ListFranchiseeCommissionsQuery | FranchiseeCommissionsSummaryQuery,
  ): SQL[] {
    const conditions: SQL[] = [
      eq(commissions.franchiseeId, query.franchiseeId),
      inArray(commissions.cityId, query.cityIds),
    ];

    if (query.establishmentId) {
      conditions.push(eq(commissions.establishmentId, query.establishmentId));
    }

    if (query.billingType) {
      conditions.push(eq(invoices.billingType, query.billingType));
    }

    if (query.dateFrom) {
      conditions.push(gte(commissions.createdAt, new Date(query.dateFrom)));
    }

    if (query.dateTo) {
      const endDate = new Date(query.dateTo);
      endDate.setUTCHours(23, 59, 59, 999);
      conditions.push(lte(commissions.createdAt, endDate));
    }

    return conditions;
  }
}
