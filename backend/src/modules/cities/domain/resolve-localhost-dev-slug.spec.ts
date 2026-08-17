import {
  allowsLocalhostSlugFallback,
  extractSlugFromLocalhostHostname,
} from '~/modules/cities/domain/resolve-localhost-dev-slug';

describe('resolve-localhost-dev-slug', () => {
  it('extracts slug from {slug}.localhost hostnames', () => {
    expect(extractSlugFromLocalhostHostname('huga.localhost')).toBe('huga');
    expect(extractSlugFromLocalhostHostname('HUGA.LOCALHOST:3000')).toBe(
      'huga',
    );
    expect(extractSlugFromLocalhostHostname('bauru-sp.localhost')).toBe(
      'bauru-sp',
    );
  });

  it('returns null for non-localhost dev hosts', () => {
    expect(extractSlugFromLocalhostHostname('huga.com.br')).toBeNull();
    expect(extractSlugFromLocalhostHostname('localhost')).toBeNull();
    expect(extractSlugFromLocalhostHostname('bauru.guia.local')).toBeNull();
  });

  it('allows slug fallback outside production', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'dev';
    expect(allowsLocalhostSlugFallback()).toBe(true);
    process.env.NODE_ENV = 'prod';
    expect(allowsLocalhostSlugFallback()).toBe(false);
    process.env.NODE_ENV = previous;
  });
});
