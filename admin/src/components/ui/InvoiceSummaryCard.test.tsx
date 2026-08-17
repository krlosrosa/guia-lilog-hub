/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import axe from 'axe-core';

import { InvoiceSummaryCard } from '~/components/ui/InvoiceSummaryCard';

const quote = {
  monthlyPrice: 99,
  nextCycleDate: '2026-09-13T00:00:00.000Z',
  split: {
    franchiseeName: 'Ana Paula',
    cityLabel: 'Bauru/SP',
    commissionRate: 20,
    commissionAmount: 19.8,
  },
};

describe('InvoiceSummaryCard', () => {
  it('renders totals and split transparency block', () => {
    render(
      <InvoiceSummaryCard
        quote={quote}
        cityName="Bauru"
        stateCode="SP"
        establishmentName="Restaurante Sabor Bauru"
      />,
    );

    expect(screen.getByText(/Resumo da Contratação/i)).toBeInTheDocument();
    expect(screen.getByText(/R\$ 99,00 \/ mês/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Devido Hoje/i)).toBeInTheDocument();
    expect(screen.getByText(/Ana Paula/i)).toBeInTheDocument();
    expect(screen.getByText(/20%/i)).toBeInTheDocument();
  });

  it('has no critical axe violations', async () => {
    const { container } = render(
      <InvoiceSummaryCard
        quote={quote}
        cityName="Bauru"
        stateCode="SP"
        establishmentName="Restaurante Sabor Bauru"
      />,
    );

    const results = await axe.run(container);
    expect(results.violations.filter((item) => item.impact === 'critical')).toEqual([]);
  });
});
