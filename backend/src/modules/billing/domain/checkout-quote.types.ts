import type { ActiveFranchiseeByCityDto } from '~/modules/franchisees/domain/franchisee-repository.port';

export interface CheckoutSplitPreviewDto {
  franchiseeName: string;
  cityLabel: string;
  commissionRate: number;
  commissionAmount: number;
}

export interface CheckoutQuoteDto {
  monthlyPrice: number;
  nextCycleDate: string;
  split: CheckoutSplitPreviewDto | null;
}

export function computeNextCycleDate(reference = new Date()): string {
  const next = new Date(reference);
  next.setDate(next.getDate() + 30);
  return next.toISOString();
}

export function buildCheckoutQuote(input: {
  monthlyPrice: number;
  cityName: string;
  stateCode: string;
  franchisee: ActiveFranchiseeByCityDto | null;
  referenceDate?: Date;
}): CheckoutQuoteDto {
  const cityLabel = `${input.cityName}/${input.stateCode}`;
  const franchisee = input.franchisee;

  const split =
    franchisee?.walletId && franchisee.franchiseeName
      ? {
          franchiseeName: franchisee.franchiseeName,
          cityLabel,
          commissionRate: franchisee.commissionRate,
          commissionAmount:
            Math.round(
              ((input.monthlyPrice * franchisee.commissionRate) / 100) * 100,
            ) / 100,
        }
      : null;

  return {
    monthlyPrice: input.monthlyPrice,
    nextCycleDate: computeNextCycleDate(input.referenceDate),
    split,
  };
}
