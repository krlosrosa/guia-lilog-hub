export type CheckoutIntent =
  | 'BASE_SUBSCRIPTION'
  | 'MODULE'
  | 'SERVICE'
  | 'PAYMENT_METHOD_CHANGE';

export type CheckoutSessionStatus =
  | 'PENDING'
  | 'PAID'
  | 'FULFILLED'
  | 'CANCELED'
  | 'EXPIRED'
  | 'FAILED';

/**
 * Wallet and rate in force when the intent was created, kept for audit only.
 * Commission is always recalculated from the effective split in the webhook
 * payload — never from this snapshot.
 */
export interface CheckoutSplitSnapshot {
  franchiseeId: string;
  walletId: string;
  percentageValue: number;
}

export type CheckoutSessionTransitionReason =
  | 'CHECKOUT_SESSION_ALREADY_TERMINAL'
  | 'CHECKOUT_SESSION_INVALID_TRANSITION';

export type CheckoutSessionTransition =
  | { ok: true }
  | { ok: false; reason: CheckoutSessionTransitionReason };

export const TERMINAL_CHECKOUT_SESSION_STATUSES: readonly CheckoutSessionStatus[] =
  ['FULFILLED', 'CANCELED', 'EXPIRED', 'FAILED'];

/** Statuses that hold the slot of the partial unique index in the database. */
export const OPEN_CHECKOUT_SESSION_STATUSES: readonly CheckoutSessionStatus[] = [
  'PENDING',
  'PAID',
];
