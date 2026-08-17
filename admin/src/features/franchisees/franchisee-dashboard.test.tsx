/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';

import { FranchiseeDashboard } from '~/features/franchisees/franchisee-dashboard';

describe('FranchiseeDashboard', () => {
  it('links to commissions and clients panels', () => {
    render(
      <FranchiseeDashboard
        profile={{
          name: 'Ana Paula',
          email: 'ana@example.com',
          commissionRate: 20,
          cities: [
            {
              cityId: 'city-1',
              name: 'Bauru',
              stateCode: 'SP',
              slug: 'bauru-sp',
              isActive: true,
            },
          ],
        }}
      />,
    );

    expect(screen.getByRole('link', { name: /Abrir comissões/i })).toHaveAttribute(
      'href',
      '/comissoes',
    );
    expect(screen.getByRole('link', { name: /Abrir clientes/i })).toHaveAttribute(
      'href',
      '/clientes',
    );
    expect(screen.queryByText(/Em breve/i)).not.toBeInTheDocument();
  });
});
