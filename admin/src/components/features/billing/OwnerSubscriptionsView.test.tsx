/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { mockTrack, mockCreateHostedCheckoutForPaymentMethodChange, mockCancelEstablishmentSubscription, mockRefresh } = vi.hoisted(() => ({
  mockTrack: vi.fn(),
  mockCreateHostedCheckoutForPaymentMethodChange: vi.fn(),
  mockCancelEstablishmentSubscription: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('~/lib/analytics/track', () => ({
  track: (...args: unknown[]) => mockTrack(...args),
}));

vi.mock('~/actions/checkout.actions', () => ({
  createHostedCheckoutForPaymentMethodChange: (
    ...args: unknown[]
  ) => mockCreateHostedCheckoutForPaymentMethodChange(...args),
}));

vi.mock('~/actions/owner-billing.actions', () => ({
  cancelEstablishmentSubscription: (...args: unknown[]) =>
    mockCancelEstablishmentSubscription(...args),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

import { OwnerSubscriptionsView } from '~/components/features/billing/OwnerSubscriptionsView';
import type { OwnerSubscriptionCardData } from '~/features/owner-billing/owner-billing.types';

function buildCard(
  status: OwnerSubscriptionCardData['overview']['status'],
  overrides: Partial<OwnerSubscriptionCardData> = {},
): OwnerSubscriptionCardData {
  return {
    establishmentId: 'est-1',
    establishmentName: 'Restaurante Sabor Bauru',
    addressSummary: 'Rua Rio Branco, 12-30',
    categoryLabel: 'Restaurante e padaria',
    isComplete: true,
    overview: {
      establishmentId: 'est-1',
      status,
      trialDaysRemaining: status === 'TRIAL' ? 5 : null,
      paidUntil: status === 'TRIAL' ? '2026-08-18T00:00:00.000Z' : null,
      nextDueDate: status === 'ACTIVE' ? '2026-09-05T00:00:00.000Z' : null,
      graceEndsAt: status === 'GRACE' ? '2026-08-20T00:00:00.000Z' : null,
      isVitrineEligible: status !== 'SUSPENDED',
      baseSubscriptionId: status === 'ACTIVE' ? 'sub-base-1' : null,
      paymentMethod: {
        billingType: status === 'ACTIVE' ? 'CREDIT_CARD' : null,
        cardBrand: status === 'ACTIVE' ? 'Mastercard' : null,
        cardLast4: status === 'ACTIVE' ? '4821' : null,
      },
      activeModules:
        status === 'ACTIVE'
          ? [
              {
                subscriptionId: 'sub-mod-1',
                catalogItemId: 'cat-1',
                name: 'Destaque na Busca',
                contractedPrice: 29,
                nextDueDate: '2026-09-05T00:00:00.000Z',
                billingType: 'CREDIT_CARD',
              },
            ]
          : [],
      servicePurchases: [],
    },
    ...overrides,
  };
}

describe('OwnerSubscriptionsView', () => {
  beforeEach(() => {
    mockTrack.mockReset();
    mockCreateHostedCheckoutForPaymentMethodChange.mockReset();
    mockCancelEstablishmentSubscription.mockReset();
    mockRefresh.mockReset();
    mockCreateHostedCheckoutForPaymentMethodChange.mockResolvedValue({
      ok: true,
      data: {
        sessionId: 'session-1',
        checkoutUrl: 'https://sandbox.asaas.com/checkoutSession/show/test',
        expiresAt: '2026-08-14T14:00:00.000Z',
      },
    });
    vi.stubGlobal('location', { assign: vi.fn() });
  });

  it('renders trial row with days remaining and subscribe CTA', () => {
    render(
      <OwnerSubscriptionsView
        cards={[buildCard('TRIAL')]}
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    expect(screen.getByText(/5 dias restantes/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Assinar/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('subscription-card-trial'),
    ).toHaveClass('bg-[var(--color-warning-surface)]/25');
  });

  it('hides subscribe CTA when status is AWAITING_PRICING', () => {
    render(
      <OwnerSubscriptionsView
        cards={[buildCard('AWAITING_PRICING')]}
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    expect(
      screen.getByText(/A franquia ainda não definiu o valor da mensalidade/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Assinar/i }),
    ).not.toBeInTheDocument();
  });

  it('renders active row with modules and payment method', () => {
    render(
      <OwnerSubscriptionsView
        cards={[buildCard('ACTIVE')]}
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    const activeRow = screen.getByTestId('subscription-card-active');
    expect(activeRow).toHaveTextContent('Ativa');
    expect(screen.getByText(/Destaque na Busca/i)).toBeInTheDocument();
    expect(screen.getByText(/Mastercard \*\*\*\* 4821/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Trocar pagamento/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Assinar/i }),
    ).not.toBeInTheDocument();
  });

  it('redirects to hosted checkout when changing payment method', async () => {
    const user = userEvent.setup();

    render(
      <OwnerSubscriptionsView
        cards={[buildCard('ACTIVE')]}
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    await user.click(
      screen.getByRole('button', { name: /Trocar pagamento/i }),
    );

    expect(mockCreateHostedCheckoutForPaymentMethodChange).toHaveBeenCalledWith({
      subscriptionId: 'sub-base-1',
    });
    expect(window.location.assign).toHaveBeenCalledWith(
      'https://sandbox.asaas.com/checkoutSession/show/test',
    );
  });

  it('renders grace row with attention styling', () => {
    render(
      <OwnerSubscriptionsView
        cards={[buildCard('GRACE')]}
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    expect(screen.getByText(/Carência/i)).toBeInTheDocument();
    expect(
      screen.getByTestId('subscription-card-grace'),
    ).toHaveClass('bg-[var(--color-error-surface)]/20');
  });

  it('renders suspended row with attention styling', () => {
    render(
      <OwnerSubscriptionsView
        cards={[buildCard('SUSPENDED')]}
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    expect(
      screen.getByTestId('subscription-card-suspended'),
    ).toHaveClass('bg-[var(--color-error-surface)]/20');
  });

  it('tracks owner_subscription_start_click when subscribe CTA is clicked', async () => {
    const user = userEvent.setup();

    render(
      <OwnerSubscriptionsView
        cards={[buildCard('TRIAL')]}
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    await user.click(screen.getByRole('link', { name: /Assinar/i }));

    expect(mockTrack).toHaveBeenCalledWith('owner_subscription_start_click', {
      subscription_status: 'trial',
    });
  });

  it('uses responsive layout classes for mobile and desktop breakpoints', () => {
    render(
      <OwnerSubscriptionsView
        cards={[buildCard('TRIAL')]}
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    const view = screen.getByTestId('owner-subscriptions-view');
    expect(view.querySelector('.grid-cols-1.md\\:grid-cols-3')).toBeTruthy();
    expect(view.querySelector('.sm\\:flex-row')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Assinar/i })).toHaveClass(
      'min-h-[40px]',
    );
    expect(screen.getByTestId('owner-subscriptions-view')).toContainElement(
      screen.getByRole('table'),
    );
  });

  it('shows cancel button for active subscriptions and opens dialog', async () => {
    const user = userEvent.setup();

    render(
      <OwnerSubscriptionsView
        cards={[buildCard('ACTIVE')]}
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    await user.click(
      screen.getByRole('button', { name: /Cancelar assinatura/i }),
    );

    expect(mockTrack).toHaveBeenCalledWith('owner_subscription_cancel_start', {
      subscription_status: 'active',
    });
    expect(screen.getByTestId('cancel-subscription-dialog')).toBeInTheDocument();
  });

  it('hides cancel button during trial', () => {
    render(
      <OwnerSubscriptionsView
        cards={[buildCard('TRIAL')]}
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    expect(
      screen.queryByRole('button', { name: /Cancelar assinatura/i }),
    ).not.toBeInTheDocument();
  });

  it('confirms cancellation and refreshes the page', async () => {
    const user = userEvent.setup();
    mockCancelEstablishmentSubscription.mockResolvedValue({
      ok: true,
      data: {
        subscription: {
          id: 'sub-base-1',
          status: 'CANCELED',
          paidUntil: '2026-09-05',
        },
        canceledModuleSubscriptionIds: ['sub-mod-1'],
      },
    });

    render(
      <OwnerSubscriptionsView
        cards={[buildCard('ACTIVE')]}
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    await user.click(
      screen.getByRole('button', { name: /Cancelar assinatura/i }),
    );
    await user.click(
      screen.getByRole('button', { name: /Confirmar cancelamento/i }),
    );

    expect(mockCancelEstablishmentSubscription).toHaveBeenCalledWith({
      subscriptionId: 'sub-base-1',
      reason: undefined,
      notes: undefined,
    });
    expect(mockTrack).toHaveBeenCalledWith('owner_subscription_cancel_confirm', {
      subscription_status: 'active',
      has_reason: false,
    });
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('shows canceled banner for canceled subscriptions', () => {
    render(
      <OwnerSubscriptionsView
        cards={[
          buildCard('CANCELED', {
            overview: {
              ...buildCard('CANCELED').overview,
              paidUntil: '2026-09-05T00:00:00.000Z',
              baseSubscriptionId: 'sub-base-1',
            },
          }),
        ]}
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    expect(screen.getByTestId('subscription-canceled-banner')).toBeInTheDocument();
    expect(
      screen.getAllByRole('link', { name: /Assinar novamente/i }).length,
    ).toBeGreaterThan(0);
  });
});
