/**
 * @vitest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PricingCityTable } from '~/components/ui/PricingCityTable';
import type { PricingCityRow } from '~/features/admin-billing/billing.types';

const pricedRow: PricingCityRow = {
  cityId: 'city-1',
  cityName: 'Bauru',
  stateCode: 'SP',
  slug: 'bauru',
  cityIsActive: true,
  monthlyPrice: 99,
  pricingStatus: 'PRICED',
  updatedAt: '2026-08-13T00:00:00.000Z',
  franchise: {
    franchiseeId: 'fr-1',
    franchiseeName: 'Ana Paula',
    commissionRate: 20,
    walletStatus: 'CONNECTED',
  },
};

const awaitingRow: PricingCityRow = {
  cityId: 'city-2',
  cityName: 'Marília',
  stateCode: 'SP',
  slug: 'marilia',
  cityIsActive: true,
  monthlyPrice: null,
  pricingStatus: 'AWAITING_PRICING',
  updatedAt: null,
  franchise: {
    franchiseeId: 'fr-2',
    franchiseeName: 'Marcos Silva',
    commissionRate: 20,
    walletStatus: 'PENDING',
  },
};

describe('PricingCityTable', () => {
  it('renders priced and awaiting pricing states', () => {
    render(
      <PricingCityTable
        rows={[pricedRow, awaitingRow]}
        onEditPrice={vi.fn()}
      />,
    );

    expect(screen.getByText('R$ 99,00 / mês')).toBeInTheDocument();
    expect(screen.getByText('Não Configurado')).toBeInTheDocument();
    expect(screen.getByText('Conectada')).toBeInTheDocument();
    expect(screen.getByText('Pendente Wallet')).toBeInTheDocument();
  });

  it('renders empty state when there are no rows', () => {
    render(<PricingCityTable rows={[]} onEditPrice={vi.fn()} />);

    expect(screen.getByText('Nenhuma cidade cadastrada')).toBeInTheDocument();
  });

  it('calls onEditPrice when action button is activated via keyboard', async () => {
    const onEditPrice = vi.fn();
    render(
      <PricingCityTable rows={[pricedRow]} onEditPrice={onEditPrice} />,
    );

    const button = screen.getByRole('button', {
      name: 'Editar Preço para Bauru / SP',
    });
    button.focus();
    await userEvent.keyboard('{Enter}');

    expect(onEditPrice).toHaveBeenCalledWith(pricedRow);
  });
});
