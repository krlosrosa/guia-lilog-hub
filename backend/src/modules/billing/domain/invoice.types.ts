import type { PaginatedResult } from '~/common/pagination/pagination';
import type { InvoiceStatus } from '~/modules/billing/domain/invoice.entity';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';

export type InvoiceStatusFilter = InvoiceStatus | 'PAID' | 'OPEN';

export type InvoiceSortField = 'dueDate' | 'amount' | 'status';

export type InvoiceSortOrder = 'asc' | 'desc';

export interface ListEstablishmentInvoicesQuery {
  establishmentId: string;
  page: number;
  limit: number;
  status?: InvoiceStatusFilter;
  dueDateFrom?: string;
  dueDateTo?: string;
  sortBy?: InvoiceSortField;
  sortOrder?: InvoiceSortOrder;
}

export interface EstablishmentInvoiceListItemDto {
  id: string;
  dueDate: string;
  paidAt: string | null;
  description: string;
  billingType: BillingType;
  paymentMethodLabel: string;
  amount: number;
  status: InvoiceStatus;
  invoiceUrl: string | null;
}

export interface EstablishmentInvoicesSummaryDto {
  paidTotalLast12Months: number;
  paidCountLast12Months: number;
  openTotal: number;
  openCount: number;
  nextScheduledDueDate: string | null;
  nextScheduledAmount: number | null;
}

export type PaginatedEstablishmentInvoicesResult =
  PaginatedResult<EstablishmentInvoiceListItemDto> & {
    summary: EstablishmentInvoicesSummaryDto;
  };

export interface InvoicePixDto {
  encodedImage: string;
  payload: string;
  expirationDate: string;
}
