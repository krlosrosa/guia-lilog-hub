import {
  buildCheckoutSplitSnapshot,
  buildSubscriptionSplit,
} from '~/modules/billing/domain/services/billing-split.service';

describe('buildSubscriptionSplit', () => {
  it('returns split when franchisee has wallet', () => {
    const split = buildSubscriptionSplit({
      franchiseeId: '11111111-1111-4111-8111-111111111111',
      franchiseeName: 'Franquia Teste',
      commissionRate: 12.5,
      walletId: 'wal_000000000001',
    });

    expect(split).toEqual([
      { walletId: 'wal_000000000001', percentualValue: 12.5 },
    ]);
  });

  it('omits split when city has no franchisee', () => {
    expect(buildSubscriptionSplit(null)).toBeUndefined();
  });

  it('omits split when franchisee has no wallet', () => {
    const split = buildSubscriptionSplit({
      franchiseeId: '11111111-1111-4111-8111-111111111111',
      franchiseeName: 'Franquia Teste',
      commissionRate: 10,
      walletId: null,
    });

    expect(split).toBeUndefined();
  });
});

describe('buildCheckoutSplitSnapshot', () => {
  it('names the rate percentageValue, never percentualValue', () => {
    const snapshot = buildCheckoutSplitSnapshot({
      franchiseeId: '11111111-1111-4111-8111-111111111111',
      franchiseeName: 'Franquia Teste',
      commissionRate: 12.5,
      walletId: 'wal_000000000001',
    });

    expect(snapshot).toEqual({
      franchiseeId: '11111111-1111-4111-8111-111111111111',
      walletId: 'wal_000000000001',
      percentageValue: 12.5,
    });
    expect(JSON.stringify(snapshot)).not.toContain('percentualValue');
  });

  it('returns null when the city has no franchisee', () => {
    expect(buildCheckoutSplitSnapshot(null)).toBeNull();
  });

  it('returns null when the franchisee has no wallet', () => {
    const snapshot = buildCheckoutSplitSnapshot({
      franchiseeId: '11111111-1111-4111-8111-111111111111',
      franchiseeName: 'Franquia Teste',
      commissionRate: 10,
      walletId: null,
    });

    expect(snapshot).toBeNull();
  });
});
