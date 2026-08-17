import { BrazilianPhone } from '~/modules/franchisees/domain/brazilian-phone.vo';

describe('BrazilianPhone', () => {
  it('normalizes formatted mobile numbers to digits only', () => {
    const phone = BrazilianPhone.create('(11) 98765-4321');
    expect(phone.toString()).toBe('11987654321');
  });

  it('accepts 10-digit landline numbers', () => {
    const phone = BrazilianPhone.create('1133334444');
    expect(phone.toString()).toBe('1133334444');
  });

  it.each(['123456789', '123456789012', '', 'abc'])(
    'rejects invalid phone %j',
    (raw) => {
      expect(() => BrazilianPhone.create(raw)).toThrow();
    },
  );

  it('compares normalized phone values', () => {
    const a = BrazilianPhone.create('11 98765-4321');
    const b = BrazilianPhone.create('11987654321');
    expect(a.equals(b)).toBe(true);
  });
});
