import type { BillingDisplayStatus } from '~/modules/billing/domain/billing-status.types';
import {
  addDays,
  BillingStatusService,
  isVitrineEligible,
  type BillingStatusDerivationInput,
} from '~/modules/billing/domain/services/billing-status.service';
import type { SubscriptionStoredStatus } from '~/modules/billing/domain/subscription.entity';

export interface BillingEligibilityWindow {
  status: BillingDisplayStatus;
  eligible: boolean;
  /** null = no expiry; only an event changes state. */
  eligibleUntil: Date | null;
}

export interface BillingEligibilityDerivationInput
  extends Omit<BillingStatusDerivationInput, 'baseSubscription'> {
  baseSubscription: {
    status: SubscriptionStoredStatus;
    paidUntil: Date | null;
    graceEndsAt: Date | null;
  } | null;
}

const billingStatusService = new BillingStatusService();

export function resolveEligibilityWindow(
  input: BillingEligibilityDerivationInput,
): BillingEligibilityWindow {
  const derived = billingStatusService.derive(input);
  const window = mapStatusToWindow(derived.status, input);

  return window;
}

function mapStatusToWindow(
  status: BillingDisplayStatus,
  input: BillingEligibilityDerivationInput,
): BillingEligibilityWindow {
  switch (status) {
    case 'TRIAL':
      return {
        status,
        eligible: true,
        eligibleUntil: addDays(input.establishmentCreatedAt, input.trialDays),
      };
    case 'AWAITING_PRICING':
    case 'ACTIVE':
      return {
        status,
        eligible: true,
        eligibleUntil: null,
      };
    case 'GRACE': {
      const graceEndsAt = input.baseSubscription?.graceEndsAt ?? null;
      return {
        status,
        eligible: true,
        eligibleUntil: graceEndsAt ? endOfUtcDay(graceEndsAt) : null,
      };
    }
    case 'SUSPENDED':
      return {
        status,
        eligible: false,
        eligibleUntil: null,
      };
    case 'CANCELED': {
      const paidUntil = input.baseSubscription?.paidUntil ?? null;
      return {
        status,
        eligible: paidUntil !== null,
        eligibleUntil: paidUntil ? endOfUtcDay(paidUntil) : null,
      };
    }
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

export function endOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      23,
      59,
      59,
      999,
    ),
  );
}

/** Cross-check: materialized billing eligibility matches vitrine rule when active + complete. */
export function billingEligibleMatchesVitrineRule(input: {
  window: BillingEligibilityWindow;
  referenceDate: Date;
  isActive: boolean;
  isComplete: boolean;
  paidUntil: Date | null;
}): boolean {
  const vitrineEligible = isVitrineEligible({
    isActive: input.isActive,
    isComplete: input.isComplete,
    status: input.window.status,
    paidUntil: input.paidUntil,
    referenceDate: input.referenceDate,
  });

  const billingEligibleForVitrine =
    input.isActive &&
    input.isComplete &&
    input.window.eligible &&
    (input.window.eligibleUntil === null ||
      input.referenceDate <= input.window.eligibleUntil);

  return vitrineEligible === billingEligibleForVitrine;
}
