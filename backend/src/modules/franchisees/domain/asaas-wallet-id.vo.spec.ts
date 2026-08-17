import { AsaasWalletId } from '~/modules/franchisees/domain/asaas-wallet-id.vo';

describe('AsaasWalletId', () => {
  const validWalletId = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';

  it('creates from a valid UUID', () => {
    const walletId = AsaasWalletId.create(validWalletId);

    expect(walletId.toString()).toBe(validWalletId);
  });

  it('trims surrounding whitespace', () => {
    const walletId = AsaasWalletId.create(`  ${validWalletId}  `);

    expect(walletId.toString()).toBe(validWalletId);
  });

  it('rejects invalid UUID formats', () => {
    expect(() => AsaasWalletId.create('not-a-uuid')).toThrow();
    expect(() => AsaasWalletId.create('')).toThrow();
  });

  it('compares equality', () => {
    const left = AsaasWalletId.create(validWalletId);
    const right = AsaasWalletId.create(validWalletId);
    const other = AsaasWalletId.create('b2c3d4e5-f6a7-4890-b123-456789abcdef');

    expect(left.equals(right)).toBe(true);
    expect(left.equals(other)).toBe(false);
  });
});
