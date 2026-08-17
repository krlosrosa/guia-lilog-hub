import {
  CHECKOUT_POLL_INTERVAL_MS,
  CHECKOUT_POLL_TIMEOUT_MS,
  isProcessingCheckoutStatus,
  isTerminalCheckoutStatus,
  resolveCheckoutReturnDisplayState,
} from '~/features/owner-billing/checkout-return.helpers';

describe('checkout-return.helpers', () => {
  it('identifies processing and terminal statuses', () => {
    expect(isProcessingCheckoutStatus('PENDING')).toBe(true);
    expect(isProcessingCheckoutStatus('PAID')).toBe(true);
    expect(isTerminalCheckoutStatus('FULFILLED')).toBe(true);
    expect(isTerminalCheckoutStatus('CANCELED')).toBe(true);
  });

  it('resolves success return as processing while session is open', () => {
    expect(
      resolveCheckoutReturnDisplayState({
        returnKind: 'sucesso',
        status: 'PAID',
        pollTimedOut: false,
      }),
    ).toBe('processing');
  });

  it('resolves fulfilled session as confirmed regardless of return route', () => {
    expect(
      resolveCheckoutReturnDisplayState({
        returnKind: 'cancelado',
        status: 'FULFILLED',
        pollTimedOut: false,
      }),
    ).toBe('confirmed');
  });

  it('maps cancel and expire routes to static states while pending', () => {
    expect(
      resolveCheckoutReturnDisplayState({
        returnKind: 'cancelado',
        status: 'PENDING',
        pollTimedOut: false,
      }),
    ).toBe('canceled');

    expect(
      resolveCheckoutReturnDisplayState({
        returnKind: 'expirado',
        status: 'PENDING',
        pollTimedOut: false,
      }),
    ).toBe('expired');
  });

  it('shows poll timeout without changing session status', () => {
    expect(
      resolveCheckoutReturnDisplayState({
        returnKind: 'sucesso',
        status: 'PAID',
        pollTimedOut: true,
      }),
    ).toBe('poll-timeout');
  });

  it('exposes polling constants aligned with backend throttle', () => {
    expect(CHECKOUT_POLL_INTERVAL_MS).toBe(3_000);
    expect(CHECKOUT_POLL_TIMEOUT_MS).toBeGreaterThan(CHECKOUT_POLL_INTERVAL_MS);
  });
});
