/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { InvoicesHistoryView } from '~/components/features/billing/InvoicesHistoryView';

const mockListEstablishmentInvoices = vi.fn();

vi.mock('~/actions/owner-billing.actions', () => ({
  listEstablishmentInvoices: (...args: unknown[]) =>
    mockListEstablishmentInvoices(...args),
}));

function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

const baseSummary = {
  paidTotalLast12Months: 128,
  paidCountLast12Months: 1,
  openTotal: 99,
  openCount: 1,
  nextScheduledDueDate: null,
  nextScheduledAmount: null,
};

describe('InvoicesHistoryView', () => {
  beforeEach(() => {
    mockListEstablishmentInvoices.mockReset();
  });

  it('renders invoice table with sortable headers and external payment link', async () => {
    mockListEstablishmentInvoices.mockResolvedValue({
      data: [
        {
          id: 'inv-1',
          dueDate: '2026-08-10',
          paidAt: null,
          description: 'Mensalidade Guia Comercial',
          billingType: 'PIX',
          paymentMethodLabel: 'Pix',
          amount: 99,
          status: 'OVERDUE',
          invoiceUrl: 'https://sandbox.asaas.com/i/pending-invoice',
        },
      ],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      summary: baseSummary,
    });

    renderWithQuery(
      <InvoicesHistoryView
        establishments={[{ id: 'est-1', name: 'Mercado São José' }]}
        initialEstablishmentId="est-1"
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Histórico de Faturas & Recibos',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: /Ordenar por Competência \/ Venc\./i }),
    ).toHaveAttribute('aria-sort', 'descending');

    await waitFor(() => {
      expect(screen.getByText('Mensalidade Guia Comercial')).toBeInTheDocument();
    });

    const payLink = screen.getByTestId('invoice-pay-link-inv-1');
    expect(payLink).toHaveAttribute(
      'href',
      'https://sandbox.asaas.com/i/pending-invoice',
    );
    expect(payLink).toHaveAttribute('target', '_blank');
    expect(payLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByRole('button', { name: 'Pagar Pix' })).not.toBeInTheDocument();
  });

  it('shows explanatory state for payable legacy invoices without invoice_url', async () => {
    mockListEstablishmentInvoices.mockResolvedValue({
      data: [
        {
          id: 'inv-legacy',
          dueDate: '2026-08-10',
          paidAt: null,
          description: 'Fatura legada',
          billingType: 'PIX',
          paymentMethodLabel: 'Pix',
          amount: 49,
          status: 'PENDING',
          invoiceUrl: null,
        },
      ],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      summary: baseSummary,
    });

    renderWithQuery(
      <InvoicesHistoryView
        establishments={[{ id: 'est-1', name: 'Mercado São José' }]}
        initialEstablishmentId="est-1"
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    expect(
      await screen.findByTestId('invoice-pay-unavailable-inv-legacy'),
    ).toHaveTextContent(/Link de pagamento indisponível/i);
    expect(screen.queryByRole('link', { name: /Pagar fatura/i })).not.toBeInTheDocument();
  });
});
