import {
  ExpireGracePeriodsUseCase,
  isGracePeriodExpired,
} from '~/modules/billing/application/use-cases/expire-grace-periods/expire-grace-periods.use-case';
import type { SyncEstablishmentBillingEligibilityUseCase } from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.use-case';
import type { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';
import { Subscription } from '~/modules/billing/domain/subscription.entity';

function createGraceSubscription(graceEndsAt: Date): Subscription {
  const subscription = Subscription.createBaseFromCheckout({
    establishmentId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    billingType: 'PIX',
    contractedPriceCents: 9990,
    asaasSubscriptionId: 'sub_grace_test',
    nextDueDate: new Date('2026-08-01T00:00:00.000Z'),
  });
  subscription.enterGrace(graceEndsAt);
  return subscription;
}

describe('isGracePeriodExpired', () => {
  it('returns false on the grace end date', () => {
    const graceEndsAt = new Date('2026-08-11T00:00:00.000Z');
    const asOfDate = new Date('2026-08-11T12:00:00.000Z');

    expect(isGracePeriodExpired(graceEndsAt, asOfDate)).toBe(false);
  });

  it('returns true the day after grace ends', () => {
    const graceEndsAt = new Date('2026-08-11T00:00:00.000Z');
    const asOfDate = new Date('2026-08-12T00:00:00.000Z');

    expect(isGracePeriodExpired(graceEndsAt, asOfDate)).toBe(true);
  });
});

describe('ExpireGracePeriodsUseCase', () => {
  it('suspends only grace subscriptions with expired grace end date', async () => {
    const expiredGrace = createGraceSubscription(
      new Date('2026-08-10T00:00:00.000Z'),
    );
    const activeGrace = createGraceSubscription(
      new Date('2026-08-13T00:00:00.000Z'),
    );
    const store = new Map<string, Subscription>([
      [expiredGrace.id, expiredGrace],
      [activeGrace.id, activeGrace],
    ]);

    const repository: SubscriptionRepository = {
      findById: async (id) => store.get(id) ?? null,
      findByAsaasSubscriptionId: async () => null,
      findBaseByEstablishmentIds: async () => new Map(),
      findByEstablishmentId: async () => [],
      findBillableByCityId: async () => [],
      findBaseInGraceWithExpiredGraceEnd: async (asOfDate) =>
        [...store.values()].filter(
          (subscription) =>
            subscription.kind === 'BASE' &&
            subscription.status === 'GRACE' &&
            subscription.graceEndsAt &&
            isGracePeriodExpired(subscription.graceEndsAt, asOfDate),
        ),
      save: async (subscription) => {
        store.set(subscription.id, subscription);
      },
    };

    const syncUseCase = {
      execute: vi.fn().mockResolvedValue({ updatedCount: 1 }),
    };

    const useCase = new ExpireGracePeriodsUseCase(
      repository,
      syncUseCase as unknown as SyncEstablishmentBillingEligibilityUseCase,
    );
    const referenceDate = new Date('2026-08-12T00:00:00.000Z');

    const firstRun = await useCase.execute({ referenceDate });
    expect(firstRun.suspendedCount).toBe(1);
    expect(firstRun.syncedEstablishmentCount).toBe(1);
    expect(store.get(expiredGrace.id)?.status).toBe('SUSPENDED');
    expect(store.get(activeGrace.id)?.status).toBe('GRACE');
    expect(syncUseCase.execute).toHaveBeenCalledWith({
      establishmentIds: ['eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'],
      source: 'RECONCILIATION',
    });

    syncUseCase.execute.mockClear();

    const secondRun = await useCase.execute({ referenceDate });
    expect(secondRun.suspendedCount).toBe(0);
    expect(secondRun.syncedEstablishmentCount).toBe(0);
    expect(syncUseCase.execute).not.toHaveBeenCalled();
  });
});
