import {
  buildAddonPreContractPreview,
  canContractAddons,
  mapCatalogItemsForEstablishment,
  resolveAddonCatalogItemState,
} from '~/features/owner-billing/addons-catalog.helpers';
import type { CatalogItemDto } from '~/features/admin-billing/billing.types';
import type { EstablishmentBillingOverviewDto } from '~/features/owner-billing/owner-billing.types';

const moduleItem: CatalogItemDto = {
  id: 'mod-1',
  type: 'MODULE',
  name: 'Destaque na Busca',
  description: 'Posição premium',
  price: 39,
  isActive: true,
  isContractable: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const serviceItem: CatalogItemDto = {
  id: 'svc-1',
  type: 'SERVICE',
  name: 'Sessão Fotográfica',
  description: '15 fotos profissionais',
  price: 199,
  isActive: true,
  isContractable: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function buildOverview(
  status: EstablishmentBillingOverviewDto['status'],
  overrides: Partial<EstablishmentBillingOverviewDto> = {},
): EstablishmentBillingOverviewDto {
  return {
    establishmentId: 'est-1',
    status,
    trialDaysRemaining: status === 'TRIAL' ? 5 : null,
    paidUntil: null,
    nextDueDate: status === 'ACTIVE' ? '2026-09-01T00:00:00.000Z' : null,
    graceEndsAt: null,
    isVitrineEligible: status !== 'SUSPENDED',
    paymentMethod: {
      billingType: status === 'ACTIVE' ? 'CREDIT_CARD' : null,
      cardBrand: null,
      cardLast4: null,
    },
    activeModules: [],
    servicePurchases: [],
    ...overrides,
  };
}

describe('addons-catalog.helpers', () => {
  it('allows addon contracts for trial, active and grace statuses', () => {
    expect(canContractAddons(buildOverview('TRIAL'))).toBe(true);
    expect(canContractAddons(buildOverview('ACTIVE'))).toBe(true);
    expect(canContractAddons(buildOverview('GRACE'))).toBe(true);
    expect(canContractAddons(buildOverview('SUSPENDED'))).toBe(false);
    expect(canContractAddons(buildOverview('AWAITING_PRICING'))).toBe(false);
  });

  it('marks contracted modules and blocks duplicates', () => {
    const overview = buildOverview('ACTIVE', {
      activeModules: [
        {
          subscriptionId: 'sub-mod-1',
          catalogItemId: 'mod-1',
          name: 'Destaque na Busca',
          contractedPrice: 39,
          nextDueDate: '2026-09-01T00:00:00.000Z',
          billingType: 'CREDIT_CARD',
        },
      ],
    });

    expect(resolveAddonCatalogItemState(moduleItem, overview).state).toBe(
      'contracted',
    );
  });

  it('blocks module contract without eligible base subscription', () => {
    const result = resolveAddonCatalogItemState(
      moduleItem,
      buildOverview('SUSPENDED'),
    );

    expect(result.state).toBe('blocked');
    expect(result.blockReason).toMatch(/mensalidade ativa ou trial/i);
  });

  it('marks pending service purchases and hides inactive catalog items', () => {
    const overview = buildOverview('ACTIVE', {
      servicePurchases: [
        {
          id: 'purchase-1',
          catalogItemId: 'svc-1',
          name: 'Sessão Fotográfica',
          price: 199,
          status: 'PENDING_PAYMENT',
          billingType: 'PIX',
        },
      ],
    });

    expect(resolveAddonCatalogItemState(serviceItem, overview).state).toBe(
      'pending_payment',
    );

    const mapped = mapCatalogItemsForEstablishment(
      [serviceItem, { ...moduleItem, id: 'mod-inactive', isActive: false }],
      overview,
    );

    expect(mapped).toHaveLength(1);
    expect(mapped[0]?.id).toBe('svc-1');
  });

  it('builds addon pre-contract preview from catalog price and overview cycle', () => {
    const preview = buildAddonPreContractPreview(
      moduleItem,
      buildOverview('ACTIVE'),
    );

    expect(preview.price).toBe(39);
    expect(preview.billingType).toBe('CREDIT_CARD');
    expect(preview.nextCycleDate).toBe('2026-09-01T00:00:00.000Z');
  });
});
