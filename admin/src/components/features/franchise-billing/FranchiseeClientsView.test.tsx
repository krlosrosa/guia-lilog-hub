/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { FranchiseeClientsView } from '~/components/features/franchise-billing/FranchiseeClientsView';

const trackMock = vi.fn();

vi.mock('~/lib/analytics/track', () => ({
  track: (...args: unknown[]) => trackMock(...args),
}));

vi.mock('~/actions/franchisee-billing.actions', () => ({
  listFranchiseeClients: vi.fn(async () => ({
    data: [
      {
        establishmentId: 'est-1',
        establishmentName: 'Mercado São José',
        ownerName: 'Marcos Prado',
        ownerPhone: '14988776655',
        billingStatus: 'GRACE',
        contractedModules: [],
      },
      {
        establishmentId: 'est-2',
        establishmentName: 'Restaurante Sabor Bauru',
        ownerName: 'Carlos Silva',
        ownerPhone: '14991234567',
        billingStatus: 'TRIAL',
        contractedModules: [],
      },
    ],
    meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
  })),
}));

function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

describe('FranchiseeClientsView', () => {
  it('renders client table with grace highlight and whatsapp action', async () => {
    renderWithQuery(
      <FranchiseeClientsView commissionRate={20} cityLabels={['Bauru/SP']} />,
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Gestão de Clientes & Adimplência',
      }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Mercado São José')).toBeInTheDocument();
    });

    expect(screen.getByText(/Risco de suspensão/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Auxiliar cobrança/i }),
    ).toHaveAttribute('href', expect.stringContaining('wa.me'));
  });
});
