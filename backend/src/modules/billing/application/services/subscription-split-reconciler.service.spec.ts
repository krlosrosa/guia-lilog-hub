import type { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { SubscriptionSplitReconciler } from '~/modules/billing/application/services/subscription-split-reconciler.service';
import type { FranchiseesFacade } from '~/modules/franchisees/application/facades/franchisees.facade';

describe('SubscriptionSplitReconciler', () => {
  const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const asaasSubscriptionId = 'sub_checkout_001';

  it('applies subscription split when franchisee has wallet', async () => {
    const franchiseesFacade = {
      findActiveByCity: vi.fn(async () => ({
        franchiseeId: '22222222-2222-4222-8222-222222222222',
        franchiseeName: 'Franquia Teste',
        commissionRate: 40,
        walletId: 'wal_000000000001',
      })),
    } satisfies Pick<FranchiseesFacade, 'findActiveByCity'>;

    const asaasProvider = {
      updateSubscriptionSplit: vi.fn(async () => undefined),
    } satisfies Pick<AsaasProvider, 'updateSubscriptionSplit'>;

    const reconciler = new SubscriptionSplitReconciler(
      franchiseesFacade as FranchiseesFacade,
      asaasProvider as AsaasProvider,
    );

    await reconciler.reconcile({ asaasSubscriptionId, cityId });

    expect(franchiseesFacade.findActiveByCity).toHaveBeenCalledWith(cityId);
    expect(asaasProvider.updateSubscriptionSplit).toHaveBeenCalledWith(
      asaasSubscriptionId,
      [{ walletId: 'wal_000000000001', percentualValue: 40 }],
    );
  });

  it('no-ops when city has no active franchisee', async () => {
    const asaasProvider = {
      updateSubscriptionSplit: vi.fn(async () => undefined),
    } satisfies Pick<AsaasProvider, 'updateSubscriptionSplit'>;

    const reconciler = new SubscriptionSplitReconciler(
      {
        findActiveByCity: vi.fn(async () => null),
      } as FranchiseesFacade,
      asaasProvider as AsaasProvider,
    );

    await reconciler.reconcile({ asaasSubscriptionId, cityId });

    expect(asaasProvider.updateSubscriptionSplit).not.toHaveBeenCalled();
  });

  it('no-ops when franchisee has no wallet', async () => {
    const asaasProvider = {
      updateSubscriptionSplit: vi.fn(async () => undefined),
    } satisfies Pick<AsaasProvider, 'updateSubscriptionSplit'>;

    const reconciler = new SubscriptionSplitReconciler(
      {
        findActiveByCity: vi.fn(async () => ({
          franchiseeId: '22222222-2222-4222-8222-222222222222',
          franchiseeName: 'Franquia Teste',
          commissionRate: 40,
          walletId: null,
        })),
      } as FranchiseesFacade,
      asaasProvider as AsaasProvider,
    );

    await reconciler.reconcile({ asaasSubscriptionId, cityId });

    expect(asaasProvider.updateSubscriptionSplit).not.toHaveBeenCalled();
  });

  it('propagates Asaas provider errors', async () => {
    const providerError = new Error('Asaas split update failed');

    const reconciler = new SubscriptionSplitReconciler(
      {
        findActiveByCity: vi.fn(async () => ({
          franchiseeId: '22222222-2222-4222-8222-222222222222',
          franchiseeName: 'Franquia Teste',
          commissionRate: 40,
          walletId: 'wal_000000000001',
        })),
      } as FranchiseesFacade,
      {
        updateSubscriptionSplit: vi.fn(async () => {
          throw providerError;
        }),
      } as AsaasProvider,
    );

    await expect(
      reconciler.reconcile({ asaasSubscriptionId, cityId }),
    ).rejects.toThrow(providerError);
  });
});
