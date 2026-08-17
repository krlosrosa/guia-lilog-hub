/**
 * @vitest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const mockCreateCatalogItem = vi.fn();
const mockUpdateCatalogItem = vi.fn();
const mockSetCityPrice = vi.fn();

vi.mock('~/actions/billing-admin.actions', () => ({
  createCatalogItem: (...args: unknown[]) => mockCreateCatalogItem(...args),
  updateCatalogItem: (...args: unknown[]) => mockUpdateCatalogItem(...args),
  setCityPrice: (...args: unknown[]) => mockSetCityPrice(...args),
}));

import { AdminPricingCatalogView } from '~/components/features/admin-billing/AdminPricingCatalogView';

const catalogModule = {
  id: 'cat-1',
  type: 'MODULE' as const,
  name: 'Destaque na Busca',
  description: 'Posição garantida nos 3 primeiros resultados',
  price: 39,
  isActive: true,
  isContractable: true,
  createdAt: '2026-08-13T00:00:00.000Z',
  updatedAt: '2026-08-13T00:00:00.000Z',
};

const catalogServiceInactive = {
  id: 'cat-2',
  type: 'SERVICE' as const,
  name: 'Sessão Fotográfica',
  description: '15 fotos profissionais',
  price: 199,
  isActive: false,
  isContractable: false,
  createdAt: '2026-08-13T00:00:00.000Z',
  updatedAt: '2026-08-13T00:00:00.000Z',
};

describe('AdminPricingCatalogView', () => {
  it('shows wallet pendencies alert', () => {
    render(
      <AdminPricingCatalogView
        initialPendencies={[
          {
            franchiseeId: 'fr-1',
            name: 'Marcos Silva',
            email: 'marcos@example.com',
            phone: '14999999999',
            commissionRate: 20,
            cityCount: 1,
          },
        ]}
      />,
    );

    expect(
      screen.getByText('Pendência de Carteira Asaas Detectada'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Marcos Silva/)).toBeInTheDocument();
  });

  it('renders inactive catalog item as visually distinct', () => {
    render(
      <AdminPricingCatalogView
        initialCatalog={{
          data: [catalogModule, catalogServiceInactive],
          meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
        }}
      />,
    );

    expect(screen.getByText('Desativado')).toBeInTheDocument();
    expect(screen.getByText('Sessão Fotográfica')).toHaveClass('line-through');
  });

  it('submits catalog create with mapped error on failure', async () => {
    mockCreateCatalogItem.mockResolvedValue({
      ok: false,
      error: { message: 'Não foi possível criar o item do catálogo. Tente novamente.' },
    });

    render(<AdminPricingCatalogView />);

    await userEvent.click(
      screen.getByRole('button', { name: 'Novo item no catálogo' }),
    );

    await userEvent.type(screen.getByLabelText('Nome'), 'Novo Módulo');
    await userEvent.type(screen.getByLabelText('Preço (R$)'), '25');

    await userEvent.click(screen.getByRole('button', { name: 'Criar item' }));

    expect(mockCreateCatalogItem).toHaveBeenCalledWith({
      type: 'MODULE',
      name: 'Novo Módulo',
      description: null,
      price: 25,
    });
    expect(
      screen.getByText(
        'Não foi possível criar o item do catálogo. Tente novamente.',
      ),
    ).toBeInTheDocument();
  });

  it('toggles catalog item active state', async () => {
    mockUpdateCatalogItem.mockResolvedValue({
      ok: true,
      data: { ...catalogModule, isActive: false },
    });

    render(
      <AdminPricingCatalogView
        initialCatalog={{
          data: [catalogModule],
          meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
        }}
      />,
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Desativar Destaque na Busca' }),
    );

    expect(mockUpdateCatalogItem).toHaveBeenCalledWith('cat-1', {
      isActive: false,
    });
  });
});
