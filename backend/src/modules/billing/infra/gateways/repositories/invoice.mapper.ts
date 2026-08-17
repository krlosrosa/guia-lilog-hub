import type { invoices } from '~/core/database/schema/invoices.schema';
import { Invoice } from '~/modules/billing/domain/invoice.entity';
import { Money } from '~/modules/billing/domain/money.vo';

type InvoiceRow = typeof invoices.$inferSelect;

export function invoiceToEntity(row: InvoiceRow): Invoice {
  return new Invoice({
    id: row.id,
    asaasPaymentId: row.asaasPaymentId,
    subscriptionId: row.subscriptionId,
    servicePurchaseId: row.servicePurchaseId,
    establishmentId: row.establishmentId,
    cityId: row.cityId,
    amountCents: Money.fromDecimalBrl(Number(row.amount)).toCents(),
    billingType: row.billingType,
    status: row.status,
    dueDate: parseDateOnly(row.dueDate),
    paidAt: row.paidAt,
    invoiceUrl: row.invoiceUrl,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export function invoiceToRow(invoice: Invoice): {
  id: string;
  asaasPaymentId: string;
  subscriptionId: string | null;
  servicePurchaseId: string | null;
  establishmentId: string;
  cityId: string;
  amount: string;
  billingType: Invoice['billingType'];
  status: Invoice['status'];
  dueDate: string;
  paidAt: Date | null;
  invoiceUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
} {
  return {
    id: invoice.id,
    asaasPaymentId: invoice.asaasPaymentId,
    subscriptionId: invoice.subscriptionId,
    servicePurchaseId: invoice.servicePurchaseId,
    establishmentId: invoice.establishmentId,
    cityId: invoice.cityId,
    amount: invoice.amount.toString(),
    billingType: invoice.billingType,
    status: invoice.status,
    dueDate: formatDateOnly(invoice.dueDate),
    paidAt: invoice.paidAt,
    invoiceUrl: invoice.invoiceUrl,
    createdAt: invoice.createdAt,
    updatedAt: invoice.updatedAt,
  };
}

function formatDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}
