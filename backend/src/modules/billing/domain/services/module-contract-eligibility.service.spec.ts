import { canContractModule } from '~/modules/billing/domain/services/module-contract-eligibility.service';

describe('canContractModule', () => {
  it.each(['TRIAL', 'ACTIVE', 'GRACE'] as const)(
    'allows module contract when billing status is %s',
    (status) => {
      expect(canContractModule(status)).toBe(true);
    },
  );

  it.each(['SUSPENDED', 'AWAITING_PRICING', 'CANCELED'] as const)(
    'blocks module contract when billing status is %s',
    (status) => {
      expect(canContractModule(status)).toBe(false);
    },
  );
});
