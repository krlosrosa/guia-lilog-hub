/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { mockCreateAddonHostedCheckout, mockAssign } = vi.hoisted(() => ({
  mockCreateAddonHostedCheckout: vi.fn(),
  mockAssign: vi.fn(),
}));

vi.mock('~/actions/owner-billing.actions', () => ({
  createAddonHostedCheckout: (...args: unknown[]) =>
    mockCreateAddonHostedCheckout(...args),
}));

import { AddonsCatalogView } from '~/components/features/billing/AddonsCatalogView';
import type { AddonsCatalogPageData } from '~/features/owner-billing/addons-catalog.types';

const baseData: AddonsCatalogPageData = {
  cityName: 'Bauru',
  stateCode: 'SP',
  initialEstablishmentId: 'est-1',
  catalogItems: [
    {
      id: 'mod-1',
      type: 'MODULE',
      name: 'Destaque na Busca',
      description: 'Posição premium na categoria',
      price: 39,
      isActive: true,
      isContractable: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'svc-1',
      type: 'SERVICE',
      name: 'Sessão Fotográfica',
      description: '15 fotos profissionais',
      price: 199,
      isActive: true,
      isContractable: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  establishments: [
    {
      establishment: {
        id: 'est-1',
        name: 'Restaurante Sabor Bauru',
        category: 'RESTAURANT',
        addressSummary: 'Rua 1',
        isComplete: true,
        isActive: true,
        resumeGroupHint: null,
      },
      statusLabel: 'Ativo',
      overview: {
        establishmentId: 'est-1',
        status: 'ACTIVE',
        trialDaysRemaining: null,
        paidUntil: null,
        nextDueDate: '2026-09-01T00:00:00.000Z',
        graceEndsAt: null,
        isVitrineEligible: true,
        paymentMethod: {
          billingType: 'PIX',
          cardBrand: null,
          cardLast4: null,
        },
        activeModules: [
          {
            subscriptionId: 'sub-mod-2',
            catalogItemId: 'mod-2',
            name: 'Cardápio Digital',
            contractedPrice: 49,
            nextDueDate: '2026-09-01T00:00:00.000Z',
            billingType: 'PIX',
          },
        ],
        servicePurchases: [],
      },
    },
    {
      establishment: {
        id: 'est-2',
        name: 'Mercado São José',
        category: 'MARKET',
        addressSummary: 'Rua 2',
        isComplete: true,
        isActive: true,
        resumeGroupHint: null,
      },
      statusLabel: 'Suspenso',
      overview: {
        establishmentId: 'est-2',
        status: 'SUSPENDED',
        trialDaysRemaining: null,
        paidUntil: null,
        nextDueDate: null,
        graceEndsAt: null,
        isVitrineEligible: false,
        paymentMethod: {
          billingType: null,
          cardBrand: null,
          cardLast4: null,
        },
        activeModules: [],
        servicePurchases: [],
      },
    },
  ],
};

describe('AddonsCatalogView', () => {
  beforeEach(() => {
    mockCreateAddonHostedCheckout.mockReset();
    mockAssign.mockReset();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { assign: mockAssign },
    });
  });

  it('renders module and service sections with pricing labels', () => {
    render(
      <AddonsCatalogView {...baseData} cityName="Bauru" stateCode="SP" />,
    );

    expect(screen.getByText(/Módulos Extras Mensais/i)).toBeInTheDocument();
    expect(screen.getByText(/Serviços Avulsos/i)).toBeInTheDocument();
    expect(screen.getByText(/R\$ 39,00 \/ mês/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Pagamento único: R\$ 199,00 único/i),
    ).toBeInTheDocument();
  });

  it('blocks module contract when establishment has no eligible subscription', () => {
    render(
      <AddonsCatalogView
        {...baseData}
        initialEstablishmentId="est-2"
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    const moduleCard = screen.getByTestId('catalog-module-card-mod-1');
    expect(
      within(moduleCard).getByText(/mensalidade ativa ou trial/i),
    ).toBeInTheDocument();
    expect(
      within(moduleCard).getByRole('button', { name: /Contratar/i }),
    ).toBeDisabled();
  });

  it('opens confirmation dialog with invoice summary and redirects module checkout', async () => {
    const user = userEvent.setup();

    mockCreateAddonHostedCheckout.mockResolvedValue({
      ok: true,
      data: {
        sessionId: 'sess-mod-1',
        checkoutUrl: 'https://sandbox.asaas.com/checkout/show/module',
        expiresAt: '2026-08-15T00:00:00.000Z',
      },
    });

    render(
      <AddonsCatalogView {...baseData} cityName="Bauru" stateCode="SP" />,
    );

    await user.click(
      screen.getByRole('button', { name: /^Contratar$/i }),
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Forma de cobrança/i)).toBeInTheDocument();
    expect(screen.getByText(/Próximo ciclo em/i)).toBeInTheDocument();
    expect(screen.getByText(/página segura do/i)).toBeInTheDocument();

    await user.click(screen.getByTestId('addon-hosted-checkout-cta'));

    expect(mockCreateAddonHostedCheckout).toHaveBeenCalledWith({
      establishmentId: 'est-1',
      intent: 'MODULE',
      catalogItemId: 'mod-1',
    });
    expect(mockAssign).toHaveBeenCalledWith(
      'https://sandbox.asaas.com/checkout/show/module',
    );
  });

  it('redirects service checkout with SERVICE intent', async () => {
    const user = userEvent.setup();

    mockCreateAddonHostedCheckout.mockResolvedValue({
      ok: true,
      data: {
        sessionId: 'sess-svc-1',
        checkoutUrl: 'https://sandbox.asaas.com/checkout/show/service',
        expiresAt: '2026-08-15T00:00:00.000Z',
      },
    });

    render(
      <AddonsCatalogView {...baseData} cityName="Bauru" stateCode="SP" />,
    );

    await user.click(screen.getByRole('button', { name: /Comprar serviço/i }));
    await user.click(screen.getByTestId('addon-hosted-checkout-cta'));

    expect(mockCreateAddonHostedCheckout).toHaveBeenCalledWith({
      establishmentId: 'est-1',
      intent: 'SERVICE',
      catalogItemId: 'svc-1',
    });
    expect(mockAssign).toHaveBeenCalledWith(
      'https://sandbox.asaas.com/checkout/show/service',
    );
  });

  it('uses owner-catalog-card hover class with reduced-motion fallback', () => {
    render(
      <AddonsCatalogView {...baseData} cityName="Bauru" stateCode="SP" />,
    );

    expect(screen.getByTestId('catalog-module-card-mod-1')).toHaveClass(
      'owner-catalog-card',
    );
  });
});
