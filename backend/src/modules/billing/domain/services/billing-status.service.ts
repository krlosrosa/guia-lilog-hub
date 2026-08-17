import type { BillingDisplayStatus } from '~/modules/billing/domain/billing-status.types';
import type { SubscriptionStoredStatus } from '~/modules/billing/domain/subscription.entity';

const MS_PER_DAY = 86_400_000;

/**
 * SQL fragment for future public vitrine listing (RF21).
 * `billing_status` / `paid_until` are application-derived or joined from
 * `billing.subscriptions` (BASE kind); trial and awaiting-pricing have no row.
 *
 * ```sql
 * e.is_active = TRUE
 * AND e.is_complete = TRUE
 * AND (
 *   billing_status IN ('TRIAL', 'AWAITING_PRICING', 'ACTIVE', 'GRACE')
 *   OR (billing_status = 'CANCELED' AND paid_until >= CURRENT_DATE)
 * )
 * ```
 */
export const VITRINE_ELIGIBILITY_SQL_FRAGMENT = `
e.is_active = TRUE
AND e.is_complete = TRUE
AND (
  billing_status IN ('TRIAL', 'AWAITING_PRICING', 'ACTIVE', 'GRACE')
  OR (billing_status = 'CANCELED' AND paid_until >= CURRENT_DATE)
)`.trim();

const VITRINE_ELIGIBLE_STATUSES: ReadonlySet<BillingDisplayStatus> = new Set([
  'TRIAL',
  'AWAITING_PRICING',
  'ACTIVE',
  'GRACE',
]);

export interface BillingStatusDerivationInput {
  establishmentCreatedAt: Date;
  cityHasPrice: boolean;
  trialDays: number;
  referenceDate: Date;
  isActive: boolean;
  isComplete: boolean;
  baseSubscription: {
    status: SubscriptionStoredStatus;
    paidUntil: Date | null;
  } | null;
}

export interface DerivedBillingStatusResult {
  status: BillingDisplayStatus;
  trialDaysRemaining: number | null;
  paidUntil: string | null;
  isVitrineEligible: boolean;
}

export class BillingStatusService {
  derive(input: BillingStatusDerivationInput): DerivedBillingStatusResult {
    if (input.baseSubscription) {
      const paidUntil = input.baseSubscription.paidUntil;
      const status = input.baseSubscription.status;

      return {
        status,
        trialDaysRemaining: null,
        paidUntil: formatDateOnly(paidUntil),
        isVitrineEligible: isVitrineEligible({
          isActive: input.isActive,
          isComplete: input.isComplete,
          status,
          paidUntil,
          referenceDate: input.referenceDate,
        }),
      };
    }

    const trialEndsAt = addDays(input.establishmentCreatedAt, input.trialDays);

    if (input.referenceDate < trialEndsAt) {
      return {
        status: 'TRIAL',
        trialDaysRemaining: computeTrialDaysRemaining(
          input.establishmentCreatedAt,
          input.trialDays,
          input.referenceDate,
        ),
        paidUntil: null,
        isVitrineEligible: isVitrineEligible({
          isActive: input.isActive,
          isComplete: input.isComplete,
          status: 'TRIAL',
          paidUntil: null,
          referenceDate: input.referenceDate,
        }),
      };
    }

    if (!input.cityHasPrice) {
      return {
        status: 'AWAITING_PRICING',
        trialDaysRemaining: null,
        paidUntil: null,
        isVitrineEligible: isVitrineEligible({
          isActive: input.isActive,
          isComplete: input.isComplete,
          status: 'AWAITING_PRICING',
          paidUntil: null,
          referenceDate: input.referenceDate,
        }),
      };
    }

    return {
      status: 'SUSPENDED',
      trialDaysRemaining: null,
      paidUntil: null,
      isVitrineEligible: false,
    };
  }
}

export function isVitrineEligible(input: {
  isActive: boolean;
  isComplete: boolean;
  status: BillingDisplayStatus;
  paidUntil: Date | null;
  referenceDate: Date;
}): boolean {
  if (!input.isActive || !input.isComplete) {
    return false;
  }

  if (VITRINE_ELIGIBLE_STATUSES.has(input.status)) {
    return true;
  }

  if (input.status === 'CANCELED' && input.paidUntil) {
    return (
      startOfUtcDay(input.referenceDate) <= startOfUtcDay(input.paidUntil)
    );
  }

  return false;
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function startOfUtcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function computeTrialDaysRemaining(
  createdAt: Date,
  trialDays: number,
  referenceDate: Date,
): number {
  const trialEndsAt = addDays(createdAt, trialDays);

  if (referenceDate >= trialEndsAt) {
    return 0;
  }

  const msRemaining = trialEndsAt.getTime() - referenceDate.getTime();
  return Math.ceil(msRemaining / MS_PER_DAY);
}

function formatDateOnly(value: Date | null): string | null {
  if (!value) {
    return null;
  }

  return value.toISOString().slice(0, 10);
}
