import {
  billingEligibleMatchesVitrineRule,
  endOfUtcDay,
  resolveEligibilityWindow,
} from '~/modules/billing/domain/services/billing-eligibility.service';
import { addDays } from '~/modules/billing/domain/services/billing-status.service';

describe('resolveEligibilityWindow', () => {
  const trialDays = 15;
  const createdAt = new Date('2026-01-01T00:00:00.000Z');
  const referenceDate = new Date('2026-01-10T00:00:00.000Z');

  const baseInput = {
    establishmentCreatedAt: createdAt,
    cityHasPrice: true,
    trialDays,
    referenceDate,
    isActive: true,
    isComplete: true,
    baseSubscription: null,
  };

  it('returns TRIAL with eligibleUntil at trial end', () => {
    const window = resolveEligibilityWindow(baseInput);

    expect(window.status).toBe('TRIAL');
    expect(window.eligible).toBe(true);
    expect(window.eligibleUntil).toEqual(addDays(createdAt, trialDays));
  });

  it('returns AWAITING_PRICING with no expiry', () => {
    const window = resolveEligibilityWindow({
      ...baseInput,
      cityHasPrice: false,
      referenceDate: addDays(createdAt, trialDays),
    });

    expect(window.status).toBe('AWAITING_PRICING');
    expect(window.eligible).toBe(true);
    expect(window.eligibleUntil).toBeNull();
  });

  it('returns ACTIVE with no expiry', () => {
    const window = resolveEligibilityWindow({
      ...baseInput,
      baseSubscription: {
        status: 'ACTIVE',
        paidUntil: new Date('2026-03-01T00:00:00.000Z'),
        graceEndsAt: null,
      },
    });

    expect(window.status).toBe('ACTIVE');
    expect(window.eligible).toBe(true);
    expect(window.eligibleUntil).toBeNull();
  });

  it('returns GRACE with eligibleUntil at end of grace day UTC', () => {
    const graceEndsAt = new Date('2026-02-01T12:00:00.000Z');
    const window = resolveEligibilityWindow({
      ...baseInput,
      baseSubscription: {
        status: 'GRACE',
        paidUntil: null,
        graceEndsAt,
      },
    });

    expect(window.status).toBe('GRACE');
    expect(window.eligible).toBe(true);
    expect(window.eligibleUntil).toEqual(endOfUtcDay(graceEndsAt));
  });

  it('returns SUSPENDED as ineligible', () => {
    const window = resolveEligibilityWindow({
      ...baseInput,
      referenceDate: addDays(createdAt, trialDays),
    });

    expect(window.status).toBe('SUSPENDED');
    expect(window.eligible).toBe(false);
    expect(window.eligibleUntil).toBeNull();
  });

  it('returns CANCELED with paidUntil window', () => {
    const paidUntil = new Date('2026-03-15T00:00:00.000Z');
    const window = resolveEligibilityWindow({
      ...baseInput,
      baseSubscription: {
        status: 'CANCELED',
        paidUntil,
        graceEndsAt: null,
      },
    });

    expect(window.status).toBe('CANCELED');
    expect(window.eligible).toBe(true);
    expect(window.eligibleUntil).toEqual(endOfUtcDay(paidUntil));
  });

  it('returns CANCELED without paidUntil as ineligible', () => {
    const window = resolveEligibilityWindow({
      ...baseInput,
      baseSubscription: {
        status: 'CANCELED',
        paidUntil: null,
        graceEndsAt: null,
      },
    });

    expect(window.status).toBe('CANCELED');
    expect(window.eligible).toBe(false);
    expect(window.eligibleUntil).toBeNull();
  });

  it('does not use isActive/isComplete for the window itself', () => {
    const windowActive = resolveEligibilityWindow(baseInput);
    const windowInactive = resolveEligibilityWindow({
      ...baseInput,
      isActive: false,
      isComplete: false,
    });

    expect(windowInactive).toEqual(windowActive);
  });
});

describe('billingEligibleMatchesVitrineRule', () => {
  const paidUntil = new Date('2026-03-15T00:00:00.000Z');

  it.each([
    ['TRIAL', true, null],
    ['AWAITING_PRICING', true, null],
    ['ACTIVE', true, null],
    ['GRACE', true, endOfUtcDay(new Date('2026-02-01T00:00:00.000Z'))],
    ['SUSPENDED', false, null],
    ['CANCELED', true, endOfUtcDay(paidUntil)],
  ] as const)(
    'matches vitrine rule for status %s',
    (status, eligible, eligibleUntil) => {
      const referenceDate = new Date('2026-02-01T12:00:00.000Z');
      const window = { status, eligible, eligibleUntil };
      const matches = billingEligibleMatchesVitrineRule({
        window,
        referenceDate,
        isActive: true,
        isComplete: true,
        paidUntil: status === 'CANCELED' ? paidUntil : null,
      });

      expect(matches).toBe(true);
    },
  );

  it('matches when establishment is inactive (both false)', () => {
    const window = resolveEligibilityWindow({
      establishmentCreatedAt: new Date('2026-01-01T00:00:00.000Z'),
      cityHasPrice: true,
      trialDays: 15,
      referenceDate: new Date('2026-01-05T00:00:00.000Z'),
      isActive: false,
      isComplete: true,
      baseSubscription: null,
    });

    expect(
      billingEligibleMatchesVitrineRule({
        window,
        referenceDate: new Date('2026-01-05T00:00:00.000Z'),
        isActive: false,
        isComplete: true,
        paidUntil: null,
      }),
    ).toBe(true);
  });
});
