import { Injectable } from '@nestjs/common';
import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';

import {
  buildPaginatedResult,
  calculateSkip,
} from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { catalogItems } from '~/core/database/schema/catalog-items.schema';
import { invoices } from '~/core/database/schema/invoices.schema';
import { servicePurchases } from '~/core/database/schema/service-purchases.schema';
import { subscriptions } from '~/core/database/schema/subscriptions.schema';
import { InvoiceRepository } from '~/modules/billing/domain/invoice-repository.port';
import { Invoice } from '~/modules/billing/domain/invoice.entity';
import type { InvoiceStatus } from '~/modules/billing/domain/invoice.entity';
import type {
  EstablishmentInvoiceListItemDto,
  EstablishmentInvoicesSummaryDto,
  InvoiceSortField,
  InvoiceSortOrder,
  InvoiceStatusFilter,
  ListEstablishmentInvoicesQuery,
  PaginatedEstablishmentInvoicesResult,
} from '~/modules/billing/domain/invoice.types';
import {
  invoiceToEntity,
  invoiceToRow,
} from '~/modules/billing/infra/gateways/repositories/invoice.mapper';

type InvoiceListRow = {
  id: string;
  dueDate: string;
  paidAt: Date | null;
  amount: string;
  billingType: Invoice['billingType'];
  status: InvoiceStatus;
  invoiceUrl: string | null;
  subscriptionKind: 'BASE' | 'MODULE' | null;
  subscriptionCardBrand: string | null;
  subscriptionCardLast4: string | null;
  catalogItemName: string | null;
  servicePurchaseId: string | null;
};

@Injectable()
export class DrizzleInvoiceRepository extends InvoiceRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findById(id: string): Promise<Invoice | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(invoices)
      .where(eq(invoices.id, id))
      .limit(1);

    const row = rows[0];
    return row ? invoiceToEntity(row) : null;
  }

  async findByAsaasPaymentId(
    asaasPaymentId: string,
  ): Promise<Invoice | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(invoices)
      .where(eq(invoices.asaasPaymentId, asaasPaymentId))
      .limit(1);

    const row = rows[0];
    return row ? invoiceToEntity(row) : null;
  }

  async listByEstablishment(
    query: ListEstablishmentInvoicesQuery,
  ): Promise<PaginatedEstablishmentInvoicesResult> {
    const conditions = this.buildFilterConditions(query);
    const whereClause = and(...conditions);
    const orderClause = this.buildOrderClause(query.sortBy, query.sortOrder);

    const countRows = await this.drizzleService.db
      .select({ total: sql<number>`count(*)::int` })
      .from(invoices)
      .where(whereClause);

    const total = countRows[0]?.total ?? 0;
    const skip = calculateSkip(query.page, query.limit);

    const rows = await this.drizzleService.db
      .select({
        id: invoices.id,
        dueDate: invoices.dueDate,
        paidAt: invoices.paidAt,
        amount: invoices.amount,
        billingType: invoices.billingType,
        status: invoices.status,
        invoiceUrl: invoices.invoiceUrl,
        subscriptionKind: subscriptions.kind,
        subscriptionCardBrand: subscriptions.cardBrand,
        subscriptionCardLast4: subscriptions.cardLast4,
        catalogItemName: catalogItems.name,
        servicePurchaseId: invoices.servicePurchaseId,
      })
      .from(invoices)
      .leftJoin(subscriptions, eq(invoices.subscriptionId, subscriptions.id))
      .leftJoin(
        servicePurchases,
        eq(invoices.servicePurchaseId, servicePurchases.id),
      )
      .leftJoin(
        catalogItems,
        or(
          eq(subscriptions.catalogItemId, catalogItems.id),
          eq(servicePurchases.catalogItemId, catalogItems.id),
        ),
      )
      .where(whereClause)
      .orderBy(orderClause)
      .limit(query.limit)
      .offset(skip);

    const data = rows.map((row) => this.toListItemDto(row));
    const summary = await this.buildSummary(query.establishmentId);

    return {
      ...buildPaginatedResult(data, total, query.page, query.limit),
      summary,
    };
  }

  async save(invoice: Invoice): Promise<void> {
    const existing = await this.findByAsaasPaymentId(invoice.asaasPaymentId);
    const rowValues = invoiceToRow(invoice);

    if (existing) {
      await this.drizzleService.db
        .update(invoices)
        .set({
          status: rowValues.status,
          paidAt: rowValues.paidAt,
          invoiceUrl: rowValues.invoiceUrl,
          updatedAt: rowValues.updatedAt,
        })
        .where(eq(invoices.id, invoice.id));
      return;
    }

    await this.drizzleService.db.insert(invoices).values(rowValues);
  }

  private buildFilterConditions(
    query: ListEstablishmentInvoicesQuery,
  ): SQL[] {
    const conditions: SQL[] = [
      eq(invoices.establishmentId, query.establishmentId),
    ];

    const statusCondition = this.buildStatusCondition(query.status);
    if (statusCondition) {
      conditions.push(statusCondition);
    }

    if (query.dueDateFrom) {
      conditions.push(gte(invoices.dueDate, query.dueDateFrom));
    }

    if (query.dueDateTo) {
      conditions.push(lte(invoices.dueDate, query.dueDateTo));
    }

    return conditions;
  }

  private buildStatusCondition(
    status?: InvoiceStatusFilter,
  ): SQL | undefined {
    if (!status) {
      return undefined;
    }

    if (status === 'PAID') {
      return inArray(invoices.status, ['CONFIRMED', 'RECEIVED']);
    }

    if (status === 'OPEN') {
      return inArray(invoices.status, ['PENDING', 'OVERDUE']);
    }

    return eq(invoices.status, status);
  }

  private buildOrderClause(
    sortBy: InvoiceSortField = 'dueDate',
    sortOrder: InvoiceSortOrder = 'desc',
  ) {
    const direction = sortOrder === 'asc' ? asc : desc;

    if (sortBy === 'amount') {
      return direction(invoices.amount);
    }

    if (sortBy === 'status') {
      return direction(invoices.status);
    }

    return direction(invoices.dueDate);
  }

  private async buildSummary(
    establishmentId: string,
  ): Promise<EstablishmentInvoicesSummaryDto> {
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setUTCMonth(twelveMonthsAgo.getUTCMonth() - 12);
    const paidSince = twelveMonthsAgo.toISOString();

    const paidRows = await this.drizzleService.db
      .select({
        total: sql<string>`coalesce(sum(${invoices.amount}), 0)`,
        count: sql<number>`count(*)::int`,
      })
      .from(invoices)
      .where(
        and(
          eq(invoices.establishmentId, establishmentId),
          inArray(invoices.status, ['CONFIRMED', 'RECEIVED']),
          gte(invoices.paidAt, new Date(paidSince)),
        ),
      );

    const openRows = await this.drizzleService.db
      .select({
        total: sql<string>`coalesce(sum(${invoices.amount}), 0)`,
        count: sql<number>`count(*)::int`,
      })
      .from(invoices)
      .where(
        and(
          eq(invoices.establishmentId, establishmentId),
          inArray(invoices.status, ['PENDING', 'OVERDUE']),
        ),
      );

    const nextRows = await this.drizzleService.db
      .select({
        dueDate: invoices.dueDate,
        amount: invoices.amount,
      })
      .from(invoices)
      .where(
        and(
          eq(invoices.establishmentId, establishmentId),
          eq(invoices.status, 'PENDING'),
          gte(invoices.dueDate, formatDateOnly(new Date())),
        ),
      )
      .orderBy(asc(invoices.dueDate))
      .limit(1);

    const next = nextRows[0];

    return {
      paidTotalLast12Months: Number(paidRows[0]?.total ?? 0),
      paidCountLast12Months: paidRows[0]?.count ?? 0,
      openTotal: Number(openRows[0]?.total ?? 0),
      openCount: openRows[0]?.count ?? 0,
      nextScheduledDueDate: next?.dueDate ?? null,
      nextScheduledAmount: next ? Number(next.amount) : null,
    };
  }

  private toListItemDto(row: InvoiceListRow): EstablishmentInvoiceListItemDto {
    return {
      id: row.id,
      dueDate: row.dueDate,
      paidAt: row.paidAt?.toISOString() ?? null,
      description: buildInvoiceDescription(row),
      billingType: row.billingType,
      paymentMethodLabel: buildPaymentMethodLabel(row),
      amount: Number(row.amount),
      status: row.status,
      invoiceUrl: row.invoiceUrl,
    };
  }
}

function buildInvoiceDescription(row: InvoiceListRow): string {
  if (row.servicePurchaseId) {
    const name = row.catalogItemName ?? 'Serviço avulso';
    return `Serviço Avulso: ${name}`;
  }

  if (row.subscriptionKind === 'MODULE') {
    return row.catalogItemName ?? 'Módulo contratado';
  }

  return 'Mensalidade Guia Comercial';
}

function buildPaymentMethodLabel(row: InvoiceListRow): string {
  if (row.billingType === 'PIX') {
    return row.status === 'RECEIVED' || row.status === 'CONFIRMED'
      ? 'Pix instantâneo'
      : 'Pix';
  }

  if (row.subscriptionCardLast4) {
    const brand = row.subscriptionCardBrand ?? 'Cartão';
    return `${brand} **** ${row.subscriptionCardLast4}`;
  }

  if (row.status === 'OVERDUE' || row.status === 'PENDING') {
    return 'Cartão (Recusado)';
  }

  return 'Cartão de crédito';
}

function formatDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}
