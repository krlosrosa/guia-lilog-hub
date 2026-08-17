import {
  INVALID_CHECKOUT_REDIRECT_URL_REASON,
  InvalidCheckoutRedirectUrlError,
  parseAllowedCheckoutRedirectUrl,
} from '~/features/owner-billing/hosted-checkout.helpers';

describe('parseAllowedCheckoutRedirectUrl', () => {
  it('accepts production and sandbox Asaas hosts over HTTPS', () => {
    expect(
      parseAllowedCheckoutRedirectUrl(
        'https://asaas.com/checkout/show/abc',
      ).hostname,
    ).toBe('asaas.com');
    expect(
      parseAllowedCheckoutRedirectUrl(
        'https://sandbox.asaas.com/checkout/show/abc',
      ).hostname,
    ).toBe('sandbox.asaas.com');
  });

  it('rejects non-allowlisted hosts', () => {
    expect(() =>
      parseAllowedCheckoutRedirectUrl('https://evil-asaas.com/phish'),
    ).toThrow(InvalidCheckoutRedirectUrlError);
  });

  it('rejects prefix-bypass hosts such as asaas.com.evil.test', () => {
    expect(() =>
      parseAllowedCheckoutRedirectUrl('https://asaas.com.evil.test/phish'),
    ).toThrow(InvalidCheckoutRedirectUrlError);
  });

  it('rejects non-HTTPS URLs', () => {
    expect(() =>
      parseAllowedCheckoutRedirectUrl('http://sandbox.asaas.com/checkout'),
    ).toThrow(InvalidCheckoutRedirectUrlError);
  });

  it('rejects malformed URLs', () => {
    try {
      parseAllowedCheckoutRedirectUrl('not-a-url');
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidCheckoutRedirectUrlError);
      expect((error as InvalidCheckoutRedirectUrlError).reason).toBe(
        INVALID_CHECKOUT_REDIRECT_URL_REASON,
      );
    }
  });
});
