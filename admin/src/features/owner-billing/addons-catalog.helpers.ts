import type { CatalogItemDto } from '~/features/admin-billing/billing.types';
import type {
  AddonCatalogItemState,
  AddonCatalogItemViewModel,
} from '~/features/owner-billing/addons-catalog.types';
import type { EstablishmentBillingOverviewDto } from '~/features/owner-billing/owner-billing.types';

const MODULE_ELIGIBLE_STATUSES = new Set([
  'TRIAL',
  'ACTIVE',
  'GRACE',
] as const);

export function canContractAddons(
  overview: EstablishmentBillingOverviewDto,
): boolean {
  return MODULE_ELIGIBLE_STATUSES.has(overview.status);
}

export function buildEstablishmentStatusLabel(
  overview: EstablishmentBillingOverviewDto,
): string {
  const labels: Record<EstablishmentBillingOverviewDto['status'], string> = {
    TRIAL: 'Trial',
    ACTIVE: 'Ativo',
    GRACE: 'Carência',
    SUSPENDED: 'Suspenso',
    AWAITING_PRICING: 'Aguardando preço',
    CANCELED: 'Cancelado',
  };

  return labels[overview.status];
}

export function resolveAddonCatalogItemState(
  item: CatalogItemDto,
  overview: EstablishmentBillingOverviewDto,
): Pick<AddonCatalogItemViewModel, 'state' | 'blockReason'> {
  if (item.type === 'MODULE') {
    const isContracted = overview.activeModules.some(
      (module) => module.catalogItemId === item.id,
    );

    if (isContracted) {
      return {
        state: 'contracted',
        blockReason: null,
      };
    }

    if (!canContractAddons(overview)) {
      return {
        state: 'blocked',
        blockReason:
          overview.status === 'AWAITING_PRICING'
            ? 'Assine a mensalidade base antes de contratar módulos extras.'
            : 'É necessário ter mensalidade ativa ou trial vigente para contratar módulos.',
      };
    }

    return {
      state: 'available',
      blockReason: null,
    };
  }

  const pendingPurchase = overview.servicePurchases.find(
    (purchase) =>
      purchase.catalogItemId === item.id &&
      purchase.status === 'PENDING_PAYMENT',
  );

  if (pendingPurchase) {
    return {
      state: 'pending_payment',
      blockReason: null,
    };
  }

  const paidPurchase = overview.servicePurchases.find(
    (purchase) =>
      purchase.catalogItemId === item.id && purchase.status === 'PAID',
  );

  if (paidPurchase) {
    return {
      state: 'contracted',
      blockReason: null,
    };
  }

  if (!canContractAddons(overview)) {
    return {
      state: 'blocked',
      blockReason:
        'É necessário ter mensalidade ativa ou trial vigente para comprar serviços avulsos.',
    };
  }

  return {
    state: 'available',
    blockReason: null,
  };
}

export function mapCatalogItemsForEstablishment(
  catalogItems: CatalogItemDto[],
  overview: EstablishmentBillingOverviewDto,
): AddonCatalogItemViewModel[] {
  return catalogItems
    .filter((item) => item.isActive)
    .map((item) => {
      const resolved = resolveAddonCatalogItemState(item, overview);

      return {
        ...item,
        ...resolved,
      };
    });
}

export function buildAddonPreContractPreview(
  item: CatalogItemDto,
  overview: EstablishmentBillingOverviewDto,
): {
  price: number;
  billingType: 'CREDIT_CARD' | 'PIX';
  nextCycleDate: string | null;
} {
  const billingType = overview.paymentMethod.billingType ?? 'PIX';
  const nextCycleDate =
    item.type === 'MODULE'
      ? (overview.nextDueDate ?? overview.paidUntil)
      : null;

  return {
    price: item.price,
    billingType,
    nextCycleDate,
  };
}

export function toAnalyticsBillingType(
  billingType: 'CREDIT_CARD' | 'PIX',
): 'card' | 'pix' {
  return billingType === 'CREDIT_CARD' ? 'card' : 'pix';
}

export function formatAddonBillingTypeLabel(
  billingType: 'CREDIT_CARD' | 'PIX',
): string {
  if (billingType === 'CREDIT_CARD') {
    return 'Cartão de crédito recorrente';
  }

  return 'Pix';
}

export function addonStateLabel(state: AddonCatalogItemState): string | null {
  if (state === 'contracted') {
    return 'Contratado';
  }

  if (state === 'pending_payment') {
    return 'Aguardando pagamento';
  }

  if (state === 'blocked') {
    return 'Indisponível';
  }

  return null;
}
