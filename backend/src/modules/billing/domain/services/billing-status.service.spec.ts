import {
  addDays,
  BillingStatusService,
  computeTrialDaysRemaining,
  isVitrineEligible,
} from '~/modules/billing/domain/services/billing-status.service';

describe('BillingStatusService', () => {
  const service = new BillingStatusService();
  const trialDays = 15;

  const baseInput = {
    cityHasPrice: true,
    trialDays,
    isActive: true,
    isComplete: true,
    baseSubscription: null,
  };

  it('returns TRIAL with remaining days for a new establishment', () => {
    const createdAt = new Date('2026-01-01T12:00:00.000Z');
    const referenceDate = new Date('2026-01-01T18:00:00.000Z');

    const result = service.derive({
      ...baseInput,
      establishmentCreatedAt: createdAt,
      referenceDate,
    });

    expect(result.status).toBe('TRIAL');
    expect(result.trialDaysRemaining).toBe(15);
    expect(result.isVitrineEligible).toBe(true);
  });

  it('returns SUSPENDED on the 16th day when city has price and no subscription', () => {
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    const referenceDate = addDays(createdAt, trialDays);

    const result = service.derive({
      ...baseInput,
      establishmentCreatedAt: createdAt,
      referenceDate,
    });

    expect(result.status).toBe('SUSPENDED');
    expect(result.trialDaysRemaining).toBeNull();
    expect(result.isVitrineEligible).toBe(false);
  });

  it('returns AWAITING_PRICING when trial expired and city has no price', () => {
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    const referenceDate = addDays(createdAt, trialDays);

    const result = service.derive({
      ...baseInput,
      cityHasPrice: false,
      establishmentCreatedAt: createdAt,
      referenceDate,
    });

    expect(result.status).toBe('AWAITING_PRICING');
    expect(result.isVitrineEligible).toBe(true);
  });

  it('uses persisted subscription status when a base row exists', () => {
    const result = service.derive({
      ...baseInput,
      establishmentCreatedAt: new Date('2025-01-01T00:00:00.000Z'),
      referenceDate: new Date('2026-08-13T00:00:00.000Z'),
      baseSubscription: {
        status: 'GRACE',
        paidUntil: null,
      },
    });

    expect(result.status).toBe('GRACE');
    expect(result.trialDaysRemaining).toBeNull();
    expect(result.isVitrineEligible).toBe(true);
  });

  it('keeps canceled establishments eligible until paid_until', () => {
    const paidUntil = new Date('2026-08-20T00:00:00.000Z');

    const result = service.derive({
      ...baseInput,
      establishmentCreatedAt: new Date('2025-01-01T00:00:00.000Z'),
      referenceDate: new Date('2026-08-13T00:00:00.000Z'),
      baseSubscription: {
        status: 'CANCELED',
        paidUntil,
      },
    });

    expect(result.status).toBe('CANCELED');
    expect(result.paidUntil).toBe('2026-08-20');
    expect(result.isVitrineEligible).toBe(true);
  });

  it('marks canceled establishments ineligible after paid_until', () => {
    const result = service.derive({
      ...baseInput,
      establishmentCreatedAt: new Date('2025-01-01T00:00:00.000Z'),
      referenceDate: new Date('2026-08-21T00:00:00.000Z'),
      baseSubscription: {
        status: 'CANCELED',
        paidUntil: new Date('2026-08-20T00:00:00.000Z'),
      },
    });

    expect(result.isVitrineEligible).toBe(false);
  });

  it('marks incomplete establishments ineligible even during trial', () => {
    const result = service.derive({
      ...baseInput,
      isComplete: false,
      establishmentCreatedAt: new Date('2026-08-13T00:00:00.000Z'),
      referenceDate: new Date('2026-08-13T12:00:00.000Z'),
    });

    expect(result.status).toBe('TRIAL');
    expect(result.isVitrineEligible).toBe(false);
  });
});

describe('computeTrialDaysRemaining', () => {
  it('returns zero when trial has ended', () => {
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    const referenceDate = addDays(createdAt, 15);

    expect(computeTrialDaysRemaining(createdAt, 15, referenceDate)).toBe(0);
  });
});

describe('isVitrineEligible', () => {
  it('matches RF21 eligible statuses', () => {
    expect(
      isVitrineEligible({
        isActive: true,
        isComplete: true,
        status: 'AWAITING_PRICING',
        paidUntil: null,
        referenceDate: new Date('2026-08-13T00:00:00.000Z'),
      }),
    ).toBe(true);

    expect(
      isVitrineEligible({
        isActive: true,
        isComplete: true,
        status: 'SUSPENDED',
        paidUntil: null,
        referenceDate: new Date('2026-08-13T00:00:00.000Z'),
      }),
    ).toBe(false);
  });
});
