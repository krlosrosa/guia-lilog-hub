import type { InvoiceStatusAnalytics } from '~/lib/analytics/events';

export type InvoiceStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'RECEIVED'
  | 'OVERDUE'
  | 'REFUNDED'
  | 'CANCELED';

export type InvoiceStatusFilter = InvoiceStatus | 'PAID' | 'OPEN';

export type InvoiceSortField = 'dueDate' | 'amount' | 'status';

export type InvoiceSortOrder = 'asc' | 'desc';

export type EstablishmentInvoiceListItemDto = {
  id: string;
  dueDate: string;
  paidAt: string | null;
  description: string;
  billingType: 'CREDIT_CARD' | 'PIX';
  paymentMethodLabel: string;
  amount: number;
  status: InvoiceStatus;
  invoiceUrl: string | null;
};

export type EstablishmentInvoicesSummaryDto = {
  paidTotalLast12Months: number;
  paidCountLast12Months: number;
  openTotal: number;
  openCount: number;
  nextScheduledDueDate: string | null;
  nextScheduledAmount: number | null;
};

export type PaginatedEstablishmentInvoices = {
  data: EstablishmentInvoiceListItemDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  summary: EstablishmentInvoicesSummaryDto;
};

export type InvoicePixDto = {
  encodedImage: string;
  payload: string;
  expirationDate: string;
};

export type InvoicesHistoryPageData = {
  establishments: Array<{
    id: string;
    name: string;
  }>;
  initialEstablishmentId: string | null;
};

export type InvoiceSortState = {
  sortBy: InvoiceSortField;
  sortOrder: InvoiceSortOrder;
};

export type InvoiceTableSortAria =
  | 'none'
  | 'ascending'
  | 'descending'
  | 'other';

export function toAnalyticsInvoiceStatus(
  status: InvoiceStatus,
): InvoiceStatusAnalytics {
  return status === 'OVERDUE' ? 'overdue' : 'pending';
}
