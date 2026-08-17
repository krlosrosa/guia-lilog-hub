import { formatMonthlyPrice } from '~/features/admin-billing/billing-formatters';
import { formatBillingDate } from '~/features/owner-billing/owner-billing.helpers';
import type {
  EstablishmentInvoiceListItemDto,
  InvoiceSortField,
  InvoiceSortOrder,
  InvoiceSortState,
  InvoiceStatus,
  InvoiceTableSortAria,
} from '~/features/owner-billing/invoice-history.types';

const STATUS_LABELS: Record<InvoiceStatus, string> = {
  PENDING: 'PENDENTE',
  CONFIRMED: 'PAGA',
  RECEIVED: 'PAGA',
  OVERDUE: 'VENCIDA (CARÊNCIA)',
  REFUNDED: 'ESTORNADA',
  CANCELED: 'CANCELADA',
};

export function formatInvoiceAmount(amount: number): string {
  return formatMonthlyPrice(amount);
}

export function formatInvoiceStatusLabel(status: InvoiceStatus): string {
  return STATUS_LABELS[status];
}

export function isPayableInvoice(invoice: EstablishmentInvoiceListItemDto): boolean {
  return invoice.status === 'PENDING' || invoice.status === 'OVERDUE';
}

export function buildDueDateCaption(invoice: EstablishmentInvoiceListItemDto): string {
  if (invoice.paidAt) {
    const paidLabel = formatBillingDate(invoice.paidAt);
    return paidLabel ? `Pago em ${paidLabel}` : 'Pago';
  }

  if (invoice.status === 'OVERDUE') {
    return 'Vencida — regularize para manter a vitrine';
  }

  return 'Aguardando pagamento';
}

export function resolveSortAria(
  field: InvoiceSortField,
  sort: InvoiceSortState,
): InvoiceTableSortAria {
  if (sort.sortBy !== field) {
    return 'none';
  }

  return sort.sortOrder === 'asc' ? 'ascending' : 'descending';
}

export function toggleSortField(
  field: InvoiceSortField,
  current: InvoiceSortState,
): InvoiceSortState {
  if (current.sortBy !== field) {
    return { sortBy: field, sortOrder: 'asc' };
  }

  return {
    sortBy: field,
    sortOrder: current.sortOrder === 'asc' ? 'desc' : 'asc',
  };
}

export function formatInvoiceSortOrder(sortOrder: InvoiceSortOrder): string {
  return sortOrder === 'asc' ? 'crescente' : 'decrescente';
}
