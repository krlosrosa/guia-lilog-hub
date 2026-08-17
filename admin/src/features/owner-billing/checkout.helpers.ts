import { formatBrl } from '~/features/admin-billing/billing-formatters';
import type { CheckoutQuoteDto, CheckoutSplitPreview } from '~/features/owner-billing/checkout.types';
import type { CityPriceDetailDto } from '~/features/admin-billing/billing.types';

export function computeNextCycleDate(reference = new Date()): string {
  const next = new Date(reference);
  next.setDate(next.getDate() + 30);
  return next.toISOString();
}

export function buildSplitPreview(
  monthlyPrice: number,
  franchiseeName: string,
  cityLabel: string,
  commissionRate: number,
): CheckoutSplitPreview {
  const commissionAmount =
    Math.round(((monthlyPrice * commissionRate) / 100) * 100) / 100;

  return {
    franchiseeName,
    cityLabel,
    commissionRate,
    commissionAmount,
  };
}

export function buildQuoteFromCityPrice(
  cityPrice: CityPriceDetailDto,
  franchise?: {
    franchiseeName: string;
    commissionRate: number;
    walletStatus: 'CONNECTED' | 'PENDING' | 'NONE';
  } | null,
): CheckoutQuoteDto | null {
  if (cityPrice.monthlyPrice == null) {
    return null;
  }

  const cityLabel = `${cityPrice.cityName}/${cityPrice.stateCode}`;
  const split =
    franchise && franchise.walletStatus === 'CONNECTED'
      ? buildSplitPreview(
          cityPrice.monthlyPrice,
          franchise.franchiseeName,
          cityLabel,
          franchise.commissionRate,
        )
      : null;

  return {
    monthlyPrice: cityPrice.monthlyPrice,
    nextCycleDate: computeNextCycleDate(),
    split,
  };
}

export function formatSplitCommissionLabel(split: CheckoutSplitPreview): string {
  return `${split.commissionRate}% (${formatBrl(split.commissionAmount)})`;
}
