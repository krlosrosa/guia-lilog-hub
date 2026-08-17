import { describe, expect, it } from 'vitest';

import { getCategoryLabel } from '~/lib/category-labels';

describe('category-labels', () => {
  it('maps known categories to PT-BR labels', () => {
    expect(getCategoryLabel('RESTAURANT')).toBe('Restaurante');
    expect(getCategoryLabel('BEAUTY')).toBe('Beleza');
  });

  it('falls back to Outros for unknown or null categories', () => {
    expect(getCategoryLabel(null)).toBe('Outros');
    expect(getCategoryLabel('UNKNOWN')).toBe('Outros');
  });
});
