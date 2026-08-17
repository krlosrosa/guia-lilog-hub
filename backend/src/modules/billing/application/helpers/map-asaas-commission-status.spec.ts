import { describe, expect, it } from 'vitest';

import { mapAsaasPaymentStatusToCommissionStatus } from '~/modules/billing/application/helpers/map-asaas-commission-status';

describe('mapAsaasPaymentStatusToCommissionStatus', () => {
  it('maps RECEIVED to SETTLED and CONFIRMED to CONFIRMED', () => {
    expect(mapAsaasPaymentStatusToCommissionStatus('RECEIVED')).toBe('SETTLED');
    expect(mapAsaasPaymentStatusToCommissionStatus('CONFIRMED')).toBe('CONFIRMED');
  });
});
