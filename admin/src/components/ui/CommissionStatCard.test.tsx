/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import axe from 'axe-core';

import { CommissionStatCard } from '~/components/ui/CommissionStatCard';

describe('CommissionStatCard', () => {
  it('renders metric with aria-label', () => {
    render(
      <CommissionStatCard
        label="Comissão no período"
        value="R$ 1.240,00"
        caption="42 clientes com repasse"
        trendLabel="+18% vs mês anterior"
        variant="positive"
      />,
    );

    expect(
      screen.getByRole('status', {
        name: 'Comissão no período: R$ 1.240,00. 42 clientes com repasse',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('+18% vs mês anterior')).toBeInTheDocument();
  });

  it('has no critical axe violations', async () => {
    const { container } = render(
      <CommissionStatCard label="Taxa vigente" value="20,00%" />,
    );

    const results = await axe.run(container);
    expect(results.violations.filter((item) => item.impact === 'critical')).toEqual([]);
  });
});
