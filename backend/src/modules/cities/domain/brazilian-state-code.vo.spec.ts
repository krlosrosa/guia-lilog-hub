import { BrazilianStateCode } from '~/modules/cities/domain/brazilian-state-code.vo';

describe('BrazilianStateCode', () => {
  it('normalizes lowercase input to uppercase UF', () => {
    const code = BrazilianStateCode.create('sp');
    expect(code.toString()).toBe('SP');
  });

  it.each(['XX', 'S', 'SPA', ''])('rejects invalid UF %j', (raw) => {
    expect(() => BrazilianStateCode.create(raw)).toThrow();
  });

  it('accepts all valid Brazilian UFs', () => {
    expect(() => BrazilianStateCode.create('RJ')).not.toThrow();
    expect(() => BrazilianStateCode.create('AC')).not.toThrow();
  });
});
