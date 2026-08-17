/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
  mockCreateHostedCheckout: vi.fn(),
  mockTrack: vi.fn(),
  mockAssign: vi.fn(),
}));

vi.mock('~/actions/checkout.actions', () => ({
  createHostedCheckout: (...args: unknown[]) =>
    mocks.mockCreateHostedCheckout(...args),
}));

vi.mock('~/lib/analytics/track', () => ({
  track: (...args: unknown[]) => mocks.mockTrack(...args),
}));

import { OwnerCheckoutView } from '~/components/features/billing/OwnerCheckoutView';
import type { CheckoutPageData } from '~/features/owner-billing/checkout.types';

function buildCheckoutData(
  overrides: Partial<CheckoutPageData> = {},
): CheckoutPageData {
  return {
    establishment: {
      id: 'est-1',
      name: 'Restaurante Sabor Bauru',
      addressSummary: null,
      category: 'RESTAURANT',
      isComplete: true,
      isActive: true,
      resumeGroupHint: null,
    },
    overview: {
      establishmentId: 'est-1',
      status: 'TRIAL',
      trialDaysRemaining: 5,
      paidUntil: null,
      nextDueDate: null,
      graceEndsAt: null,
      isVitrineEligible: true,
      paymentMethod: { billingType: null, cardBrand: null, cardLast4: null },
      activeModules: [],
      servicePurchases: [],
    },
    owner: {
      name: 'Carlos',
      email: 'carlos@example.com',
      phone: '14999990000',
      profileComplete: true,
    },
    quote: {
      monthlyPrice: 99.9,
      nextCycleDate: '2026-09-13T00:00:00.000Z',
      split: null,
    },
    cityName: 'Bauru',
    stateCode: 'SP',
    ...overrides,
  };
}

describe('OwnerCheckoutView', () => {
  beforeEach(() => {
    mocks.mockCreateHostedCheckout.mockReset();
    mocks.mockTrack.mockReset();
    mocks.mockAssign.mockReset();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { assign: mocks.mockAssign },
    });
  });

  it('renders summary content and hosted checkout messaging without card fields', () => {
    render(<OwnerCheckoutView data={buildCheckoutData()} />);

    expect(screen.getByTestId('owner-checkout-view')).toBeInTheDocument();
    expect(screen.getByText(/Resumo da Contratação/i)).toBeInTheDocument();
    expect(screen.getByText(/Mensalidade Base \(Bauru\/SP\)/)).toBeInTheDocument();
    expect(
      screen.getByText(/página segura do Asaas/i),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/Número do cartão/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Pix/i })).not.toBeInTheDocument();
  });

  it('keeps CTA disabled until terms are accepted', async () => {
    const user = userEvent.setup();
    render(<OwnerCheckoutView data={buildCheckoutData()} />);

    const cta = screen.getByTestId('hosted-checkout-cta');
    expect(cta).toBeDisabled();

    await user.click(screen.getByLabelText(/Autorizo a cobrança recorrente/i));
    expect(cta).toBeEnabled();
  });

  it('redirects to checkout URL after successful session creation', async () => {
    const user = userEvent.setup();
    mocks.mockCreateHostedCheckout.mockResolvedValue({
      ok: true,
      data: {
        sessionId: 'sess-1',
        checkoutUrl: 'https://sandbox.asaas.com/checkout/show/abc',
        expiresAt: '2026-08-15T00:00:00.000Z',
      },
    });

    render(<OwnerCheckoutView data={buildCheckoutData()} />);

    await user.click(screen.getByLabelText(/Autorizo a cobrança recorrente/i));
    await user.click(screen.getByTestId('hosted-checkout-cta'));

    expect(mocks.mockCreateHostedCheckout).toHaveBeenCalledWith({
      establishmentId: 'est-1',
    });
    expect(mocks.mockAssign).toHaveBeenCalledWith(
      'https://sandbox.asaas.com/checkout/show/abc',
    );
    expect(mocks.mockTrack).toHaveBeenCalledWith('owner_checkout_redirected', {
      item_type: 'base',
      value: 99.9,
    });
  });

  it('shows mapped error when session creation fails', async () => {
    const user = userEvent.setup();
    mocks.mockCreateHostedCheckout.mockResolvedValue({
      ok: false,
      error: {
        message: 'Já existe um pagamento em andamento para este plano.',
        reason: 'CHECKOUT_SESSION_ALREADY_OPEN',
      },
    });

    render(<OwnerCheckoutView data={buildCheckoutData()} />);

    await user.click(screen.getByLabelText(/Autorizo a cobrança recorrente/i));
    await user.click(screen.getByTestId('hosted-checkout-cta'));

    expect(
      screen.getByText(/pagamento em andamento/i),
    ).toBeInTheDocument();
    expect(mocks.mockAssign).not.toHaveBeenCalled();
  });
});
