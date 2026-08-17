import { Test } from '@nestjs/testing';

import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { CancelSubscriptionUseCase } from '~/modules/billing/application/use-cases/cancel-subscription.use-case';
import { SyncEstablishmentBillingEligibilityUseCase } from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.use-case';
import { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';
import { Subscription } from '~/modules/billing/domain/subscription.entity';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';

describe('CancelSubscriptionUseCase', () => {
  let useCase: CancelSubscriptionUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let findByEstablishmentId: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  let resolveForOwner: ReturnType<typeof vi.fn>;
  let cancelSubscription: ReturnType<typeof vi.fn>;
  let executeSafely: ReturnType<typeof vi.fn>;

  const ownerId = '22222222-2222-4222-8222-222222222222';
  const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const establishmentId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

  beforeEach(async () => {
    findById = vi.fn();
    findByEstablishmentId = vi.fn();
    save = vi.fn();
    resolveForOwner = vi.fn();
    cancelSubscription = vi.fn();
    executeSafely = vi.fn().mockResolvedValue(undefined);

    const moduleRef = await Test.createTestingModule({
      providers: [
        CancelSubscriptionUseCase,
        {
          provide: EstablishmentsFacade,
          useValue: { resolveForOwner },
        },
        {
          provide: SubscriptionRepository,
          useValue: { findById, findByEstablishmentId, save },
        },
        {
          provide: AsaasProvider,
          useValue: { cancelSubscription },
        },
        {
          provide: SyncEstablishmentBillingEligibilityUseCase,
          useValue: { executeSafely },
        },
      ],
    }).compile();

    useCase = moduleRef.get(CancelSubscriptionUseCase);

    resolveForOwner.mockResolvedValue({
      success: true,
      establishment: new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Shop',
        slug: 'shop',
        isComplete: true,
        isActive: true,
        createdAt: new Date(),
      }),
    });
    cancelSubscription.mockResolvedValue(undefined);
  });

  it('cascades module cancellation when base subscription is canceled', async () => {
    const baseSubscription = Subscription.createBaseFromCheckout({
      establishmentId,
      billingType: 'CREDIT_CARD',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_base',
      nextDueDate: new Date('2026-10-13T00:00:00.000Z'),
    });
    const moduleSubscription = new Subscription({
      establishmentId,
      kind: 'MODULE',
      catalogItemId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      status: 'ACTIVE',
      billingType: 'CREDIT_CARD',
      contractedPriceCents: 4990,
      asaasSubscriptionId: 'sub_module',
      nextDueDate: new Date('2026-10-13T00:00:00.000Z'),
    });

    findById.mockResolvedValue(baseSubscription);
    findByEstablishmentId.mockResolvedValue([
      baseSubscription,
      moduleSubscription,
    ]);

    const result = await useCase.execute({
      ownerId,
      cityId,
      subscriptionId: baseSubscription.id,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.result.subscription.status).toBe('CANCELED');
      expect(result.result.canceledModuleSubscriptionIds).toEqual([
        moduleSubscription.id,
      ]);
    }

    expect(cancelSubscription).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenCalledTimes(2);
    expect(moduleSubscription.isCanceled()).toBe(true);
    expect(executeSafely).toHaveBeenCalledWith({
      establishmentIds: [establishmentId],
      source: 'RECONCILIATION',
    });
  });

  it('persists optional cancellation reason and notes on the base subscription', async () => {
    const baseSubscription = Subscription.createBaseFromCheckout({
      establishmentId,
      billingType: 'CREDIT_CARD',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_base',
      nextDueDate: new Date('2026-10-13T00:00:00.000Z'),
    });

    findById.mockResolvedValue(baseSubscription);
    findByEstablishmentId.mockResolvedValue([baseSubscription]);

    const result = await useCase.execute({
      ownerId,
      cityId,
      subscriptionId: baseSubscription.id,
      reason: 'Preço acima do esperado',
      notes: 'Valor alto para o retorno.',
    });

    expect(result.success).toBe(true);
    expect(baseSubscription.cancellationReason).toBe('Preço acima do esperado');
    expect(baseSubscription.cancellationNotes).toBe('Valor alto para o retorno.');
    expect(save).toHaveBeenCalledWith(baseSubscription);
  });

  it('cancels without reason when none is provided', async () => {
    const baseSubscription = Subscription.createBaseFromCheckout({
      establishmentId,
      billingType: 'CREDIT_CARD',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_base',
      nextDueDate: new Date('2026-10-13T00:00:00.000Z'),
    });

    findById.mockResolvedValue(baseSubscription);
    findByEstablishmentId.mockResolvedValue([baseSubscription]);

    const result = await useCase.execute({
      ownerId,
      cityId,
      subscriptionId: baseSubscription.id,
    });

    expect(result.success).toBe(true);
    expect(baseSubscription.cancellationReason).toBeNull();
    expect(baseSubscription.cancellationNotes).toBeNull();
  });

  it('cancels module subscription until paid cycle end without cascading', async () => {
    const moduleSubscription = new Subscription({
      establishmentId,
      kind: 'MODULE',
      catalogItemId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      status: 'ACTIVE',
      billingType: 'CREDIT_CARD',
      contractedPriceCents: 4990,
      asaasSubscriptionId: 'sub_module',
      nextDueDate: new Date('2026-10-13T00:00:00.000Z'),
    });

    findById.mockResolvedValue(moduleSubscription);
    findByEstablishmentId.mockResolvedValue([moduleSubscription]);

    const result = await useCase.execute({
      ownerId,
      cityId,
      subscriptionId: moduleSubscription.id,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.result.subscription.status).toBe('CANCELED');
      expect(result.result.subscription.paidUntil).toBe('2026-10-13');
      expect(result.result.canceledModuleSubscriptionIds).toEqual([]);
    }

    expect(cancelSubscription).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledOnce();
    expect(moduleSubscription.isCanceled()).toBe(true);
  });
});
