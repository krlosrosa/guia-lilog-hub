import { describe, expect, it } from 'vitest';

import {
  isValidSlugFormat,
  suggestSlugFromName,
} from './identity.helpers';

describe('identity.helpers', () => {
  it('suggestSlugFromName normalizes accents and spaces', () => {
    expect(suggestSlugFromName('Padaria Nova')).toBe('padaria-nova');
    expect(suggestSlugFromName('Café & Cia')).toBe('cafe-cia');
  });

  it('validates slug format', () => {
    expect(isValidSlugFormat('padaria-nova')).toBe(true);
    expect(isValidSlugFormat('')).toBe(true);
    expect(isValidSlugFormat('slug inválido')).toBe(false);
  });
});
