import type { SplitInput } from '~/modules/billing/application/gateways/providers/asaas.types';
import type { CheckoutSplitSnapshot } from '~/modules/billing/domain/checkout-session.types';
import type { ActiveFranchiseeByCityDto } from '~/modules/franchisees/domain/franchisee-repository.port';

export function buildSubscriptionSplit(
  franchisee: ActiveFranchiseeByCityDto | null,
): SplitInput[] | undefined {
  if (!franchisee?.walletId) {
    return undefined;
  }

  return [
    {
      walletId: franchisee.walletId,
      percentualValue: franchisee.commissionRate,
    },
  ];
}

/**
 * Separate from `buildSubscriptionSplit` on purpose: the checkout API names the
 * rate `percentageValue`, while payment/subscription use `percentualValue`, and
 * the wrong name is rejected with 400 while unknown fields pass silently.
 * Returning `null` (instead of an empty list) keeps the caller omitting the
 * `splits` key entirely, which is what disables the split safely.
 */
export function buildCheckoutSplitSnapshot(
  franchisee: ActiveFranchiseeByCityDto | null,
): CheckoutSplitSnapshot | null {
  if (!franchisee?.walletId) {
    return null;
  }

  return {
    franchiseeId: franchisee.franchiseeId,
    walletId: franchisee.walletId,
    percentageValue: franchisee.commissionRate,
  };
}
