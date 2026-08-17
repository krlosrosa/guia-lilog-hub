import type { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { SyncSubscriptionSplitsUseCase } from '~/modules/billing/application/use-cases/sync-subscription-splits/sync-subscription-splits.use-case';
import type { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';
import { Subscription } from '~/modules/billing/domain/subscription.entity';
import type { FranchiseesFacade } from '~/modules/franchisees/application/facades/franchisees.facade';

describe('SyncSubscriptionSplitsUseCase', () => {
  it('updates subscription split templates for billable subscriptions in the city', async () => {
    const subscription = Subscription.createBaseFromCheckout({
      establishmentId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      billingType: 'PIX',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_city_001',
      nextDueDate: new Date('2026-08-01T00:00:00.000Z'),
    });

    const subscriptionRepository = {
      findBillableByCityId: vi.fn(async () => [subscription]),
    } satisfies Pick<SubscriptionRepository, 'findBillableByCityId'>;

    const franchiseesFacade = {
      findActiveByCity: vi.fn(async () => ({
        franchiseeId: '22222222-2222-4222-8222-222222222222',
        franchiseeName: 'Franquia Teste',
        commissionRate: 20,
        walletId: 'wal_000000000001',
      })),
    } satisfies Pick<FranchiseesFacade, 'findActiveByCity'>;

    const asaasProvider = {
      updateSubscriptionSplit: vi.fn(async () => undefined),
    } satisfies Pick<AsaasProvider, 'updateSubscriptionSplit'>;

    const useCase = new SyncSubscriptionSplitsUseCase(
      subscriptionRepository as SubscriptionRepository,
      franchiseesFacade as FranchiseesFacade,
      asaasProvider as AsaasProvider,
    );

    await useCase.execute({
      cityIds: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
    });

    expect(asaasProvider.updateSubscriptionSplit).toHaveBeenCalledWith(
      'sub_city_001',
      [{ walletId: 'wal_000000000001', percentualValue: 20 }],
    );
  });

  it('never sends empty split when franchisee has no wallet', async () => {
    const asaasProvider = {
      updateSubscriptionSplit: vi.fn(async () => undefined),
    } satisfies Pick<AsaasProvider, 'updateSubscriptionSplit'>;

    const useCase = new SyncSubscriptionSplitsUseCase(
      {
        findBillableByCityId: vi.fn(async () => []),
      } as SubscriptionRepository,
      {
        findActiveByCity: vi.fn(async () => ({
          franchiseeId: '22222222-2222-4222-8222-222222222222',
          franchiseeName: 'Franquia Teste',
          commissionRate: 20,
          walletId: null,
        })),
      } as FranchiseesFacade,
      asaasProvider as AsaasProvider,
    );

    await useCase.execute({
      cityIds: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
    });

    expect(asaasProvider.updateSubscriptionSplit).not.toHaveBeenCalled();
  });
});
