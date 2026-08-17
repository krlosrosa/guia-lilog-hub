import { buildCheckoutCallbackUrls } from '~/modules/billing/application/helpers/build-checkout-callback-urls';

const SESSION_ID = '9f2f2b8a-6a2a-4a5f-8f2a-1c2d3e4f5a6b';

describe('buildCheckoutCallbackUrls', () => {
  it('derives the subdomain from the city slug and the configured base domain', () => {
    const urls = buildCheckoutCallbackUrls({
      city: { slug: 'saopaulo', hostname: null },
      baseDomain: 'exemplo.com.br',
      sessionId: SESSION_ID,
    });

    expect(urls).toEqual({
      successUrl: `https://saopaulo.exemplo.com.br/assinaturas/checkout/sucesso?session=${SESSION_ID}`,
      cancelUrl: `https://saopaulo.exemplo.com.br/assinaturas/checkout/cancelado?session=${SESSION_ID}`,
      expiredUrl: `https://saopaulo.exemplo.com.br/assinaturas/checkout/expirado?session=${SESSION_ID}`,
    });
  });

  it('prefers the custom hostname stored for the city', () => {
    const urls = buildCheckoutCallbackUrls({
      city: { slug: 'saopaulo', hostname: 'guiasp.com.br' },
      baseDomain: 'exemplo.com.br',
      sessionId: SESSION_ID,
    });

    expect(urls.successUrl).toBe(
      `https://guiasp.com.br/assinaturas/checkout/sucesso?session=${SESSION_ID}`,
    );
    expect(urls.cancelUrl).toContain('https://guiasp.com.br/');
    expect(urls.expiredUrl).toContain('https://guiasp.com.br/');
  });

  it('falls back to the slug when the stored hostname is blank', () => {
    const urls = buildCheckoutCallbackUrls({
      city: { slug: 'campinas', hostname: '   ' },
      baseDomain: 'exemplo.com.br',
      sessionId: SESSION_ID,
    });

    expect(urls.successUrl).toContain('https://campinas.exemplo.com.br/');
  });

  it('keeps loopback callbacks on http so dev and the E2E stub work', () => {
    const urls = buildCheckoutCallbackUrls({
      city: { slug: 'saopaulo', hostname: null },
      baseDomain: 'localhost:3000',
      sessionId: SESSION_ID,
    });

    expect(urls.successUrl).toBe(
      `http://saopaulo.localhost:3000/assinaturas/checkout/sucesso?session=${SESSION_ID}`,
    );
  });

  it('uses http and the configured port for city hostnames on dev TLDs', () => {
    const urls = buildCheckoutCallbackUrls({
      city: { slug: 'sao-paulo', hostname: 'sao-paulo.guia.local' },
      baseDomain: 'guia.local:3000',
      sessionId: SESSION_ID,
    });

    expect(urls).toEqual({
      successUrl: `http://sao-paulo.guia.local:3000/assinaturas/checkout/sucesso?session=${SESSION_ID}`,
      cancelUrl: `http://sao-paulo.guia.local:3000/assinaturas/checkout/cancelado?session=${SESSION_ID}`,
      expiredUrl: `http://sao-paulo.guia.local:3000/assinaturas/checkout/expirado?session=${SESSION_ID}`,
    });
  });

  it('treats .test and .localhost hostnames as local dev over http', () => {
    const testHost = buildCheckoutCallbackUrls({
      city: { slug: 'campinas', hostname: 'campinas.guia.test' },
      baseDomain: 'guia.test:3000',
      sessionId: SESSION_ID,
    });
    const localhostHost = buildCheckoutCallbackUrls({
      city: { slug: 'campinas', hostname: 'campinas.dev.localhost' },
      baseDomain: 'dev.localhost:3000',
      sessionId: SESSION_ID,
    });

    expect(testHost.successUrl).toContain('http://campinas.guia.test:3000/');
    expect(localhostHost.successUrl).toContain(
      'http://campinas.dev.localhost:3000/',
    );
  });

  it('never adds a port to https production callbacks', () => {
    const urls = buildCheckoutCallbackUrls({
      city: { slug: 'saopaulo', hostname: 'guiasp.com.br' },
      baseDomain: 'exemplo.com.br:443',
      sessionId: SESSION_ID,
    });

    expect(urls.successUrl).toBe(
      `https://guiasp.com.br/assinaturas/checkout/sucesso?session=${SESSION_ID}`,
    );
  });

  it('normalizes the host to lower case and drops stray slashes in the base domain', () => {
    const urls = buildCheckoutCallbackUrls({
      city: { slug: 'saopaulo', hostname: 'GuiaSP.com.br' },
      baseDomain: '/exemplo.com.br/',
      sessionId: SESSION_ID,
    });

    expect(urls.successUrl).toContain('https://guiasp.com.br/');
    expect(
      buildCheckoutCallbackUrls({
        city: { slug: 'saopaulo', hostname: null },
        baseDomain: '/exemplo.com.br/',
        sessionId: SESSION_ID,
      }).successUrl,
    ).toContain('https://saopaulo.exemplo.com.br/');
  });

  it('escapes the session id instead of interpolating it raw', () => {
    const urls = buildCheckoutCallbackUrls({
      city: { slug: 'saopaulo', hostname: null },
      baseDomain: 'exemplo.com.br',
      sessionId: 'a b&c=d',
    });

    expect(urls.successUrl).toBe(
      'https://saopaulo.exemplo.com.br/assinaturas/checkout/sucesso?session=a+b%26c%3Dd',
    );
  });

  it('returns three distinct outcome paths', () => {
    const urls = buildCheckoutCallbackUrls({
      city: { slug: 'saopaulo', hostname: null },
      baseDomain: 'exemplo.com.br',
      sessionId: SESSION_ID,
    });

    expect(new URL(urls.successUrl).pathname).toBe(
      '/assinaturas/checkout/sucesso',
    );
    expect(new URL(urls.cancelUrl).pathname).toBe(
      '/assinaturas/checkout/cancelado',
    );
    expect(new URL(urls.expiredUrl).pathname).toBe(
      '/assinaturas/checkout/expirado',
    );
  });
});
