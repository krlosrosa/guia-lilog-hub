import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EstablishmentBillingContextLoader } from '~/modules/billing/application/services/establishment-billing-context.loader';
import { SyncEstablishmentBillingEligibilityUseCase } from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.use-case';
import { Subscription } from '~/modules/billing/domain/subscription.entity';
import type {
  ApplyBillingEligibilityInput,
  EstablishmentsFacade,
} from '~/modules/establishments/application/facades/establishments.facade';

const ESTABLISHMENT_TRIAL = 'eeeeeeee-eeee-4eee-8eee-eeeeeeee0001';
const ESTABLISHMENT_ACTIVE = 'eeeeeeee-eeee-4eee-8eee-eeeeeeee0002';
const ESTABLISHMENT_NO_PRICE = 'eeeeeeee-eeee-4eee-8eee-eeeeeeee0003';
const CITY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CREATED_AT = new Date('2026-01-01T00:00:00.000Z');
const REFERENCE_DATE = new Date('2026-01-21T00:00:00.000Z');
const TRIAL_CREATED_AT = new Date('2026-01-15T00:00:00.000Z');

function buildLoader(
  snapshots: Map<string, EstablishmentBillingSnapshot>,
): EstablishmentBillingContextLoader {
  return {
    load: vi.fn().mockResolvedValue({
      snapshots,
      trialDays: 15,
      referenceDate: REFERENCE_DATE,
    }),
  } as unknown as EstablishmentBillingContextLoader;
}

type EstablishmentBillingSnapshot = {
  establishmentId: string;
  context: {
    establishmentId: string;
    ownerId: string;
    cityId: string;
    createdAt: Date;
    isActive: boolean;
    isComplete: boolean;
  };
  baseSubscription: Subscription | null;
  cityHasPrice: boolean;
};

describe('SyncEstablishmentBillingEligibilityUseCase', () => {
  let applyBillingEligibility: ReturnType<typeof vi.fn>;
  let loader: EstablishmentBillingContextLoader;
  let useCase: SyncEstablishmentBillingEligibilityUseCase;

  beforeEach(() => {
    applyBillingEligibility = vi.fn().mockResolvedValue(1);

    const trialSnapshot: EstablishmentBillingSnapshot = {
      establishmentId: ESTABLISHMENT_TRIAL,
      context: {
        establishmentId: ESTABLISHMENT_TRIAL,
        ownerId: 'owner-1',
        cityId: CITY_ID,
        createdAt: TRIAL_CREATED_AT,
        isActive: true,
        isComplete: true,
      },
      baseSubscription: null,
      cityHasPrice: true,
    };

    const activeSubscription = Subscription.createBaseFromCheckout({
      establishmentId: ESTABLISHMENT_ACTIVE,
      billingType: 'PIX',
      contractedPriceCents: 9_990,
      asaasSubscriptionId: 'sub_active',
      nextDueDate: new Date('2026-03-01T00:00:00.000Z'),
    });

    const activeSnapshot: EstablishmentBillingSnapshot = {
      establishmentId: ESTABLISHMENT_ACTIVE,
      context: {
        establishmentId: ESTABLISHMENT_ACTIVE,
        ownerId: 'owner-2',
        cityId: CITY_ID,
        createdAt: CREATED_AT,
        isActive: true,
        isComplete: true,
      },
      baseSubscription: activeSubscription,
      cityHasPrice: true,
    };

    const noPriceSnapshot: EstablishmentBillingSnapshot = {
      establishmentId: ESTABLISHMENT_NO_PRICE,
      context: {
        establishmentId: ESTABLISHMENT_NO_PRICE,
        ownerId: 'owner-3',
        cityId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        createdAt: CREATED_AT,
        isActive: true,
        isComplete: true,
      },
      baseSubscription: null,
      cityHasPrice: false,
    };

    loader = buildLoader(
      new Map([
        [ESTABLISHMENT_TRIAL, trialSnapshot],
        [ESTABLISHMENT_ACTIVE, activeSnapshot],
        [ESTABLISHMENT_NO_PRICE, noPriceSnapshot],
      ]),
    );

    useCase = new SyncEstablishmentBillingEligibilityUseCase(
      loader,
      {
        applyBillingEligibility,
      } as unknown as EstablishmentsFacade,
    );
  });

  it('writes a single batch for mixed establishments', async () => {
    const result = await useCase.execute({
      establishmentIds: [
        ESTABLISHMENT_TRIAL,
        ESTABLISHMENT_ACTIVE,
        ESTABLISHMENT_NO_PRICE,
        'missing-establishment',
      ],
      source: 'WEBHOOK',
    });

    expect(result.updatedCount).toBe(1);
    expect(applyBillingEligibility).toHaveBeenCalledTimes(1);

    const rows = applyBillingEligibility.mock
      .calls[0][0] as ApplyBillingEligibilityInput[];

    expect(rows).toHaveLength(3);
    expect(rows.find((row) => row.establishmentId === ESTABLISHMENT_TRIAL)).toEqual(
      expect.objectContaining({
        status: 'TRIAL',
        eligible: true,
        source: 'WEBHOOK',
      }),
    );
    expect(rows.find((row) => row.establishmentId === ESTABLISHMENT_ACTIVE)).toEqual(
      expect.objectContaining({
        status: 'ACTIVE',
        eligible: true,
        source: 'WEBHOOK',
      }),
    );
    expect(
      rows.find((row) => row.establishmentId === ESTABLISHMENT_NO_PRICE),
    ).toEqual(
      expect.objectContaining({
        status: 'AWAITING_PRICING',
        eligible: true,
        source: 'WEBHOOK',
      }),
    );
  });

  it('returns zero without calling the facade for an empty id list', async () => {
    const result = await useCase.execute({
      establishmentIds: [],
      source: 'RECONCILIATION',
    });

    expect(result.updatedCount).toBe(0);
    expect(applyBillingEligibility).not.toHaveBeenCalled();
  });

  it('deduplicates establishment ids before loading contexts', async () => {
    await useCase.execute({
      establishmentIds: [ESTABLISHMENT_TRIAL, ESTABLISHMENT_TRIAL],
      source: 'WEBHOOK',
    });

    expect(loader.load).toHaveBeenCalledWith([ESTABLISHMENT_TRIAL]);
  });

  it('swallows errors in executeSafely without rethrowing', async () => {
    applyBillingEligibility.mockRejectedValue(new Error('db unavailable'));

    await expect(
      useCase.executeSafely({
        establishmentIds: [ESTABLISHMENT_TRIAL],
        source: 'WEBHOOK',
      }),
    ).resolves.toBeUndefined();
  });
});
