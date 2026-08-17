export function isBillingVitrineEligibleAt(
  input: {
    billingEligible: boolean;
    billingEligibleUntil: Date | null;
  },
  referenceDate: Date = new Date(),
): boolean {
  if (!input.billingEligible) {
    return false;
  }

  if (!input.billingEligibleUntil) {
    return true;
  }

  return input.billingEligibleUntil.getTime() > referenceDate.getTime();
}
