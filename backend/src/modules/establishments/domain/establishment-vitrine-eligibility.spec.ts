import { isBillingVitrineEligibleAt } from '~/modules/establishments/domain/establishment-vitrine-eligibility';

describe('isBillingVitrineEligibleAt', () => {
  const referenceDate = new Date('2026-08-15T12:00:00.000Z');

  it('returns false when billingEligible is false', () => {
    expect(
      isBillingVitrineEligibleAt(
        {
          billingEligible: false,
          billingEligibleUntil: new Date('2026-12-31T00:00:00.000Z'),
        },
        referenceDate,
      ),
    ).toBe(false);
  });

  it('returns true when eligible with no expiry window', () => {
    expect(
      isBillingVitrineEligibleAt(
        {
          billingEligible: true,
          billingEligibleUntil: null,
        },
        referenceDate,
      ),
    ).toBe(true);
  });

  it('returns true when eligibleUntil is in the future', () => {
    expect(
      isBillingVitrineEligibleAt(
        {
          billingEligible: true,
          billingEligibleUntil: new Date('2026-08-16T00:00:00.000Z'),
        },
        referenceDate,
      ),
    ).toBe(true);
  });

  it('returns false when eligibleUntil is in the past without running a job', () => {
    expect(
      isBillingVitrineEligibleAt(
        {
          billingEligible: true,
          billingEligibleUntil: new Date('2026-08-14T23:59:59.999Z'),
        },
        referenceDate,
      ),
    ).toBe(false);
  });
});
