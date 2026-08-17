import { describe, expect, it } from 'vitest';

import {
  applyHoursSuggestionToEditorState,
  applyTaxonomySuggestionToSelection,
} from '~/features/establishment-owner/ai-suggestion/ai-suggestion.helpers';
import type { EstablishmentTaxonomyOptions } from '~/features/establishment-owner/establishment.types';

describe('applyTaxonomySuggestionToSelection', () => {
  const options: EstablishmentTaxonomyOptions = {
    categories: [
      {
        id: 'root-1',
        name: 'Alimentação',
        slug: 'alimentacao',
        parentId: null,
        scope: 'GLOBAL',
      },
      {
        id: 'sub-1',
        name: 'Padaria',
        slug: 'padaria',
        parentId: 'root-1',
        scope: 'GLOBAL',
      },
    ],
    attributes: [
      {
        id: 'attr-1',
        name: 'Delivery',
        slug: 'delivery',
        scope: 'GLOBAL',
        categoryIds: ['sub-1'],
      },
    ],
  };

  it('applies valid taxonomy suggestion', () => {
    const result = applyTaxonomySuggestionToSelection(
      {
        categoryId: 'root-1',
        categoryName: 'Alimentação',
        subcategoryId: 'sub-1',
        subcategoryName: 'Padaria',
        attributes: [{ id: 'attr-1', name: 'Delivery' }],
      },
      options,
    );

    expect(result).toEqual({
      categoryId: 'root-1',
      subcategoryId: 'sub-1',
      attributeIds: ['attr-1'],
    });
  });

  it('ignores attributes outside current taxonomy options', () => {
    const result = applyTaxonomySuggestionToSelection(
      {
        categoryId: 'root-1',
        categoryName: 'Alimentação',
        subcategoryId: 'sub-1',
        subcategoryName: 'Padaria',
        attributes: [{ id: 'missing', name: 'Inexistente' }],
      },
      options,
    );

    expect(result?.attributeIds).toEqual([]);
  });
});

describe('applyHoursSuggestionToEditorState', () => {
  it('converts business hours to editor state', () => {
    const result = applyHoursSuggestionToEditorState({
      monday: { intervals: [{ open: '09:00', close: '18:00' }] },
      sunday: { closed: true },
    });

    expect(result.monday.isOpen).toBe(true);
    expect(result.monday.intervals[0]).toEqual({ open: '09:00', close: '18:00' });
    expect(result.sunday.isOpen).toBe(false);
  });
});
