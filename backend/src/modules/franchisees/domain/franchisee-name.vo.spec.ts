import { FranchiseeName } from '~/modules/franchisees/domain/franchisee-name.vo';

describe('FranchiseeName', () => {
  it('trims and accepts a valid name', () => {
    const name = FranchiseeName.create('  João Silva  ');
    expect(name.toString()).toBe('João Silva');
  });

  it.each(['', ' ', 'a'])('rejects invalid name %j', (raw) => {
    expect(() => FranchiseeName.create(raw)).toThrow();
  });

  it('rejects names longer than 255 characters', () => {
    expect(() => FranchiseeName.create('a'.repeat(256))).toThrow();
  });

  it('compares names case-insensitively', () => {
    const a = FranchiseeName.create('Maria Souza');
    const b = FranchiseeName.create('maria souza');
    expect(a.equals(b)).toBe(true);
  });
});
