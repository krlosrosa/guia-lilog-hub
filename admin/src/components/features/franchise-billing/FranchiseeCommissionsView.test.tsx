/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { FranchiseeCommissionsView } from '~/components/features/franchise-billing/FranchiseeCommissionsView';
import * as franchiseeBillingActions from '~/actions/franchisee-billing.actions';

vi.mock('~/actions/franchisee-billing.actions', () => ({
  listFranchiseeClients: vi.fn(async () => ({
    data: [
      {
        establishmentId: 'est-1',
        establishmentName: 'Restaurante Sabor Bauru',
        ownerName: 'Carlos Silva',
        ownerPhone: '14991234567',
        billingStatus: 'ACTIVE',
        contractedModules: [],
      },
    ],
    meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
  })),
  getFranchiseeCommissionsSummary: vi.fn(async () => ({
    commissionedRevenue: 1240,
    receivedRevenue: 1000,
    confirmedRevenue: 240,
    payingClientsCount: 42,
  })),
  listFranchiseeCommissions: vi.fn(async () => ({
    data: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        date: '2026-08-13T10:15:00.000Z',
        establishmentId: 'est-1',
        establishmentName: 'Restaurante Sabor Bauru',
        billingType: 'CREDIT_CARD',
        transactionAmount: 99,
        rate: 20,
        commissionAmount: 19.8,
        status: 'SETTLED',
      },
    ],
    meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
  })),
  linkFranchiseeWallet: vi.fn(),
}));

function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

describe('FranchiseeCommissionsView', () => {
  it('renders KPI cards, wallet badge and sortable extract', async () => {
    renderWithQuery(
      <FranchiseeCommissionsView
        wallet={{
          walletId: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
          commissionRate: 20,
        }}
        commissionRate={20}
        cityLabels={['Bauru/SP']}
      />,
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Extrato Financeiro de Comissões',
      }),
    ).toBeInTheDocument();

    expect(screen.getByRole('status', { name: /Carteira Asaas conectada/i })).toBeInTheDocument();
    expect(screen.getByText(/Taxa de comissão vigente/i)).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: /Ordenar por Data \/ Hora, ordem decrescente/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'Data / Hora' }),
    ).toHaveAttribute('aria-sort', 'descending');

    await waitFor(() => {
      expect(screen.getByText('Restaurante Sabor Bauru')).toBeInTheDocument();
    });

    expect(screen.getByText('+ R$ 19,80')).toBeInTheDocument();
  });

  it('shows pending wallet guidance when wallet is missing', async () => {
    renderWithQuery(
      <FranchiseeCommissionsView
        wallet={{ walletId: null, commissionRate: 20 }}
        commissionRate={20}
        cityLabels={['Bauru/SP']}
      />,
    );

    expect(await screen.findByText(/Repasse indisponível/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Informar walletId/i })).toBeInTheDocument();
  });

  it('shows load error without definitive monetary values', async () => {
    vi.mocked(franchiseeBillingActions.getFranchiseeCommissionsSummary).mockRejectedValueOnce(
      new Error('Asaas unavailable'),
    );
    vi.mocked(franchiseeBillingActions.listFranchiseeCommissions).mockRejectedValueOnce(
      new Error('Asaas unavailable'),
    );

    renderWithQuery(
      <FranchiseeCommissionsView
        wallet={{
          walletId: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
          commissionRate: 20,
        }}
        commissionRate={20}
        cityLabels={['Bauru/SP']}
      />,
    );

    expect(await screen.findByTestId('commissions-load-error')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/Não foi possível carregar/i);
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.queryByText('R$ 0,00')).not.toBeInTheDocument();
    expect(screen.getByText(/Extrato indisponível/i)).toBeInTheDocument();
  });

  it('shows empty state when there are no commissions in the period', async () => {
    vi.mocked(franchiseeBillingActions.getFranchiseeCommissionsSummary).mockResolvedValueOnce({
      commissionedRevenue: 0,
      receivedRevenue: 0,
      confirmedRevenue: 0,
      payingClientsCount: 0,
    });
    vi.mocked(franchiseeBillingActions.listFranchiseeCommissions).mockResolvedValueOnce({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    renderWithQuery(
      <FranchiseeCommissionsView
        wallet={{
          walletId: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
          commissionRate: 20,
        }}
        commissionRate={20}
        cityLabels={['Bauru/SP']}
      />,
    );

    expect(await screen.findByTestId('commissions-empty-state')).toBeInTheDocument();
    expect(
      screen.getByText(/Nenhuma comissão recebida no período/i),
    ).toBeInTheDocument();
  });
});
