import { describe, expect, it } from 'vitest';

import {
  countIncompleteEstablishments,
  formatEstablishmentCategoryLabel,
  formatEstablishmentTaxonomyLabel,
} from '~/features/establishment-owner/establishment.types';

describe('establishment.types helpers', () => {
  it('formatEstablishmentCategoryLabel returns PT label or null', () => {
    expect(formatEstablishmentCategoryLabel('RESTAURANT')).toBe(
      'Restaurante e padaria',
    );
    expect(formatEstablishmentCategoryLabel('BEAUTY')).toBe(
      'Beleza e estética',
    );
    expect(formatEstablishmentCategoryLabel(null)).toBeNull();
  });

  it('formatEstablishmentTaxonomyLabel prefers taxonomy names', () => {
    expect(
      formatEstablishmentTaxonomyLabel({
        categoryName: 'Alimentação',
        subcategoryName: 'Padaria',
        category: 'RESTAURANT',
      }),
    ).toBe('Alimentação · Padaria');
    expect(
      formatEstablishmentTaxonomyLabel({
        categoryName: null,
        category: 'RESTAURANT',
      }),
    ).toBe('Restaurante e padaria');
  });

  it('countIncompleteEstablishments counts only incomplete rows', () => {
    expect(
      countIncompleteEstablishments([
        {
          id: '1',
          name: 'A',
          category: null,
          categoryName: null,
          subcategoryName: null,
          addressSummary: null,
          isComplete: true,
          isActive: true,
          resumeGroupHint: null,
        },
        {
          id: '2',
          name: 'B',
          category: null,
          categoryName: null,
          subcategoryName: null,
          addressSummary: null,
          isComplete: false,
          isActive: true,
          resumeGroupHint: 'profile',
        },
      ]),
    ).toBe(1);
  });
});
