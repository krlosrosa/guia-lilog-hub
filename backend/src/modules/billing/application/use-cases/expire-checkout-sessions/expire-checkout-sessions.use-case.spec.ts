import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import type { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { ExpireCheckoutSessionsUseCase } from '~/modules/billing/application/use-cases/expire-checkout-sessions/expire-checkout-sessions.use-case';
import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';

const ASAAS_CHECKOUT_ID = '5d04706d-8236-4f3a-96fa-ac4d75ae5a59';
const REFERENCE_DATE = new Date('2026-08-15T12:00:00.000Z');

function expiredPendingSession(): CheckoutSession {
  const session = CheckoutSession.open({
    ownerId: 'owner-1',
    establishmentId: 'establishment-1',
    cityId: 'city-1',
    intent: 'BASE_SUBSCRIPTION',
    amountCents: 9_990,
    expiresAt: new Date('2026-08-14T13:00:00.000Z'),
  });

  session.attachAsaasCheckout({
    asaasCheckoutId: ASAAS_CHECKOUT_ID,
    checkoutUrl: 'https://sandbox.asaas.com/checkoutSession/show/test',
  });

  return session;
}

describe('ExpireCheckoutSessionsUseCase', () => {
  let findByStatusAndExpiredBefore: ReturnType<typeof vi.fn>;
  let saveSession: ReturnType<typeof vi.fn>;
  let cancelCheckout: ReturnType<typeof vi.fn>;
  let useCase: ExpireCheckoutSessionsUseCase;

  beforeEach(() => {
    findByStatusAndExpiredBefore = vi.fn();
    saveSession = vi.fn();
    cancelCheckout = vi.fn().mockResolvedValue(undefined);

    useCase = new ExpireCheckoutSessionsUseCase(
      {
        findByStatusAndExpiredBefore,
        save: saveSession,
      } as unknown as CheckoutSessionRepository,
      { cancelCheckout } as unknown as AsaasProvider,
    );
  });

  it('expires overdue pending sessions and cancels the remote checkout', async () => {
    const session = expiredPendingSession();
    findByStatusAndExpiredBefore.mockResolvedValue([session]);

    const output = await useCase.execute({ referenceDate: REFERENCE_DATE });

    expect(cancelCheckout).toHaveBeenCalledWith(ASAAS_CHECKOUT_ID);
    expect(session.status).toBe('EXPIRED');
    expect(saveSession).toHaveBeenCalledWith(session);
    expect(output).toEqual({ expiredCount: 1 });
  });

  it('still expires locally when remote cancel fails', async () => {
    const session = expiredPendingSession();
    findByStatusAndExpiredBefore.mockResolvedValue([session]);
    cancelCheckout.mockRejectedValue(new Error('Asaas unavailable'));

    const output = await useCase.execute({ referenceDate: REFERENCE_DATE });

    expect(session.status).toBe('EXPIRED');
    expect(saveSession).toHaveBeenCalledWith(session);
    expect(output).toEqual({ expiredCount: 1 });
  });

  it('skips sessions without a remote checkout id', async () => {
    const session = CheckoutSession.open({
      ownerId: 'owner-1',
      establishmentId: 'establishment-1',
      cityId: 'city-1',
      intent: 'BASE_SUBSCRIPTION',
      amountCents: 9_990,
      expiresAt: new Date('2026-08-14T13:00:00.000Z'),
    });
    findByStatusAndExpiredBefore.mockResolvedValue([session]);

    const output = await useCase.execute({ referenceDate: REFERENCE_DATE });

    expect(cancelCheckout).not.toHaveBeenCalled();
    expect(session.status).toBe('EXPIRED');
    expect(output).toEqual({ expiredCount: 1 });
  });

  it('is idempotent for sessions already in a terminal state', async () => {
    const session = expiredPendingSession();
    session.expire();
    findByStatusAndExpiredBefore.mockResolvedValue([session]);

    const output = await useCase.execute({ referenceDate: REFERENCE_DATE });

    expect(cancelCheckout).not.toHaveBeenCalled();
    expect(saveSession).not.toHaveBeenCalled();
    expect(output).toEqual({ expiredCount: 0 });
  });
});
