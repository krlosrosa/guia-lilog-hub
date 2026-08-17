import { describe, expect, it } from 'vitest';

import {
  formatInvoiceStatusLabel,
  isPayableInvoice,
  resolveSortAria,
  toggleSortField,
} from '~/features/owner-billing/invoice-history.helpers';
import type { EstablishmentInvoiceListItemDto } from '~/features/owner-billing/invoice-history.types';

const baseInvoice: EstablishmentInvoiceListItemDto = {
  id: 'inv-1',
  dueDate: '2026-08-10',
  paidAt: null,
  description: 'Mensalidade Guia Comercial',
  billingType: 'PIX',
  paymentMethodLabel: 'Pix',
  amount: 99,
  status: 'PENDING',
  invoiceUrl: null,
};

describe('invoice-history.helpers', () => {
  it('formats invoice status labels for owner table badges', () => {
    expect(formatInvoiceStatusLabel('OVERDUE')).toBe('VENCIDA (CARÊNCIA)');
    expect(formatInvoiceStatusLabel('RECEIVED')).toBe('PAGA');
  });

  it('detects payable invoices for pix action', () => {
    expect(isPayableInvoice(baseInvoice)).toBe(true);
    expect(
      isPayableInvoice({ ...baseInvoice, status: 'RECEIVED' }),
    ).toBe(false);
  });

  it('exposes accessible sort state on table headers', () => {
    expect(
      resolveSortAria('dueDate', { sortBy: 'dueDate', sortOrder: 'desc' }),
    ).toBe('descending');
    expect(
      resolveSortAria('amount', { sortBy: 'dueDate', sortOrder: 'desc' }),
    ).toBe('none');
  });

  it('toggles sort order for repeated column clicks', () => {
    expect(toggleSortField('amount', { sortBy: 'dueDate', sortOrder: 'desc' }))
      .toEqual({ sortBy: 'amount', sortOrder: 'asc' });
    expect(toggleSortField('amount', { sortBy: 'amount', sortOrder: 'asc' }))
      .toEqual({ sortBy: 'amount', sortOrder: 'desc' });
  });
});
