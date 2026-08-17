/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { act, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  mockGetCheckoutSessionStatus: vi.fn(),
  mockTrack: vi.fn(),
  mockRouterPush: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mocks.mockRouterPush,
  }),
}));

vi.mock('~/features/owner-billing/checkout-return.helpers', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('~/features/owner-billing/checkout-return.helpers')
  >();

  return {
    ...actual,
    CHECKOUT_POLL_INTERVAL_MS: 100,
    CHECKOUT_POLL_TIMEOUT_MS: 500,
    CHECKOUT_CONFIRMED_REDIRECT_MS: 200,
  };
});

vi.mock('~/actions/checkout.actions', () => ({
  getCheckoutSessionStatus: (...args: unknown[]) =>
    mocks.mockGetCheckoutSessionStatus(...args),
}));

vi.mock('~/lib/analytics/track', () => ({
  track: (...args: unknown[]) => mocks.mockTrack(...args),
}));

import { CheckoutReturnView } from '~/components/features/billing/CheckoutReturnView';
import type { CheckoutSessionStatusDto } from '~/features/owner-billing/checkout.types';

const CHECKOUT_POLL_INTERVAL_MS = 100;

function buildStatus(
  overrides: Partial<CheckoutSessionStatusDto> = {},
): CheckoutSessionStatusDto {
  return {
    sessionId: 'sess-1',
    intent: 'BASE_SUBSCRIPTION',
    status: 'PENDING',
    checkoutUrl: 'https://sandbox.asaas.com/checkout/show/abc',
    expiresAt: '2026-08-15T00:00:00.000Z',
    billingType: null,
    subscriptionId: null,
    ...overrides,
  };
}

describe('CheckoutReturnView', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mocks.mockGetCheckoutSessionStatus.mockReset();
    mocks.mockTrack.mockReset();
    mocks.mockRouterPush.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders processing state on success return without card fields', () => {
    render(
      <CheckoutReturnView
        sessionId="sess-1"
        returnKind="sucesso"
        initialStatus={buildStatus({ status: 'PAID' })}
      />,
    );

    expect(screen.getByTestId('checkout-return-view')).toBeInTheDocument();
    expect(screen.getByTestId('checkout-return-processing')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Número do cartão/i)).not.toBeInTheDocument();
  });

  it('renders canceled copy on cancel return', () => {
    render(
      <CheckoutReturnView
        sessionId="sess-1"
        returnKind="cancelado"
        initialStatus={buildStatus()}
      />,
    );

    expect(screen.getByTestId('checkout-return-canceled')).toBeInTheDocument();
    expect(screen.getByText(/Nenhum valor foi cobrado/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Tentar novamente/i }),
    ).toBeInTheDocument();
  });

  it('polls until fulfillment and announces confirmed state', async () => {
    mocks.mockGetCheckoutSessionStatus
      .mockResolvedValueOnce({
        ok: true,
        data: buildStatus({ status: 'PAID' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        data: buildStatus({
          status: 'FULFILLED',
          billingType: 'CREDIT_CARD',
          subscriptionId: 'sub-1',
        }),
      });

    render(
      <CheckoutReturnView
        sessionId="sess-1"
        returnKind="sucesso"
        initialStatus={buildStatus({ status: 'PAID' })}
      />,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CHECKOUT_POLL_INTERVAL_MS);
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CHECKOUT_POLL_INTERVAL_MS);
    });

    expect(mocks.mockGetCheckoutSessionStatus).toHaveBeenCalled();
    expect(screen.getByTestId('checkout-return-confirmed')).toBeInTheDocument();
    expect(screen.getByText(/Cartão de crédito/i)).toBeInTheDocument();
    expect(mocks.mockTrack).toHaveBeenCalledWith('owner_checkout_returned', {
      checkout_result: 'processing',
    });
    expect(mocks.mockTrack).toHaveBeenCalledWith('owner_checkout_completed', {
      billing_type: 'card',
      item_type: 'base',
      value: 0,
    });
  });

  it('auto-redirects to subscriptions after confirmation delay', async () => {
    render(
      <CheckoutReturnView
        sessionId="sess-1"
        returnKind="sucesso"
        initialStatus={buildStatus({
          status: 'FULFILLED',
          billingType: 'CREDIT_CARD',
          subscriptionId: 'sub-1',
        })}
      />,
    );

    expect(screen.getByTestId('checkout-return-confirmed')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Ir para Minhas Assinaturas/i }),
    ).toBeInTheDocument();
    expect(mocks.mockRouterPush).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });

    expect(mocks.mockRouterPush).toHaveBeenCalledWith('/assinaturas');
  });

  it('stops polling after timeout and keeps processing guidance', async () => {
    vi.useRealTimers();

    mocks.mockGetCheckoutSessionStatus.mockResolvedValue({
      ok: true,
      data: buildStatus({ status: 'PAID' }),
    });

    render(
      <CheckoutReturnView
        sessionId="sess-1"
        returnKind="sucesso"
        initialStatus={buildStatus({ status: 'PAID' })}
      />,
    );

    await waitFor(
      () => {
        expect(screen.getByTestId('checkout-return-poll-timeout')).toBeInTheDocument();
      },
      { timeout: 2_000 },
    );

    expect(
      screen.getByRole('link', { name: /Acompanhar em Minhas Assinaturas/i }),
    ).toBeInTheDocument();
  });

  it('cleans up polling timers on unmount', async () => {
    vi.useRealTimers();

    mocks.mockGetCheckoutSessionStatus.mockResolvedValue({
      ok: true,
      data: buildStatus({ status: 'PAID' }),
    });

    const { unmount } = render(
      <CheckoutReturnView
        sessionId="sess-1"
        returnKind="sucesso"
        initialStatus={buildStatus({ status: 'PAID' })}
      />,
    );

    unmount();

    await new Promise((resolve) => {
      setTimeout(resolve, 350);
    });

    expect(mocks.mockGetCheckoutSessionStatus).not.toHaveBeenCalled();
  });
});
