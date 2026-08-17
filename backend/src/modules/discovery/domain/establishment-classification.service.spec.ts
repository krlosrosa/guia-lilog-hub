import { describe, expect, it } from 'vitest';

import type {
  EffectiveAttributeForCategoryRow,
  EffectiveCategoryTreeRow,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { EstablishmentClassificationService } from '~/modules/discovery/domain/establishment-classification.service';
import {
  ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
  ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
  ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';

const rootId = '11111111-1111-4111-8111-111111111111';
const childId = '22222222-2222-4222-8222-222222222222';
const attributeId = '33333333-3333-4333-8333-333333333333';

const categories: EffectiveCategoryTreeRow[] = [
  {
    id: rootId,
    name: 'Alimentação',
    slug: 'alimentacao',
    parentId: null,
    scope: 'GLOBAL',
  },
  {
    id: childId,
    name: 'Açaí',
    slug: 'acai',
    parentId: rootId,
    scope: 'LOCAL',
  },
];

const attributes: EffectiveAttributeForCategoryRow[] = [
  {
    id: attributeId,
    name: 'Delivery',
    slug: 'delivery',
    scope: 'GLOBAL',
    categoryIds: [childId],
  },
];

describe('EstablishmentClassificationService', () => {
  it('requires subcategory when the root has children', () => {
    const result = EstablishmentClassificationService.resolve(
      categories,
      attributes,
      {
        categoryId: rootId,
        subcategoryId: null,
        attributeIds: [],
      },
    );

    expect(result).toEqual({
      valid: false,
      reason: ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
    });
  });

  it('rejects categories outside the effective tree', () => {
    const result = EstablishmentClassificationService.resolve(
      categories,
      attributes,
      {
        categoryId: '99999999-9999-4999-8999-999999999999',
        subcategoryId: null,
        attributeIds: [],
      },
    );

    expect(result).toEqual({
      valid: false,
      reason: ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
    });
  });

  it('rejects attributes not linked to the selected leaf category', () => {
    const result = EstablishmentClassificationService.resolve(
      categories,
      attributes,
      {
        categoryId: rootId,
        subcategoryId: childId,
        attributeIds: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
      },
    );

    expect(result).toEqual({
      valid: false,
      reason: ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
    });
  });

  it('accepts a valid root-only selection without attributes', () => {
    const leafOnlyCategories: EffectiveCategoryTreeRow[] = [
      {
        id: rootId,
        name: 'Serviços',
        slug: 'servicos',
        parentId: null,
        scope: 'GLOBAL',
      },
    ];

    const result = EstablishmentClassificationService.resolve(
      leafOnlyCategories,
      [],
      {
        categoryId: rootId,
        subcategoryId: null,
        attributeIds: [],
      },
    );

    expect(result).toEqual({
      valid: true,
      leafCategoryId: rootId,
      attributeIds: [],
    });
  });

  it('accepts subcategory and linked attributes', () => {
    const result = EstablishmentClassificationService.resolve(
      categories,
      attributes,
      {
        categoryId: rootId,
        subcategoryId: childId,
        attributeIds: [attributeId],
      },
    );

    expect(result).toEqual({
      valid: true,
      leafCategoryId: childId,
      attributeIds: [attributeId],
    });
  });
});
