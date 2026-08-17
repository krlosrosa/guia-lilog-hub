import { describe, expect, it } from 'vitest';

import {
  filterAttributesForSelection,
  filterCompatibleAttributeIds,
  listRootCategories,
  listSubcategories,
  rootHasSubcategories,
} from './establishment-taxonomy.helpers';

const categories = [
  {
    id: 'root-1',
    name: 'Alimentação',
    slug: 'alimentacao',
    parentId: null,
    scope: 'GLOBAL' as const,
  },
  {
    id: 'sub-1',
    name: 'Padaria',
    slug: 'padaria',
    parentId: 'root-1',
    scope: 'LOCAL' as const,
  },
  {
    id: 'root-2',
    name: 'Serviços',
    slug: 'servicos',
    parentId: null,
    scope: 'GLOBAL' as const,
  },
];

const attributes = [
  {
    id: 'attr-1',
    name: 'Delivery',
    slug: 'delivery',
    scope: 'GLOBAL' as const,
    categoryIds: ['sub-1'],
  },
  {
    id: 'attr-2',
    name: 'Estacionamento',
    slug: 'estacionamento',
    scope: 'GLOBAL' as const,
    categoryIds: ['root-2'],
  },
];

describe('establishment-taxonomy.helpers', () => {
  it('lists root categories and subcategories', () => {
    expect(listRootCategories(categories)).toHaveLength(2);
    expect(listSubcategories(categories, 'root-1')).toHaveLength(1);
    expect(rootHasSubcategories(categories, 'root-1')).toBe(true);
    expect(rootHasSubcategories(categories, 'root-2')).toBe(false);
  });

  it('filters attributes by effective category id', () => {
    expect(
      filterAttributesForSelection(attributes, 'root-1', 'sub-1'),
    ).toHaveLength(1);
    expect(
      filterAttributesForSelection(attributes, 'root-2', null),
    ).toHaveLength(1);
  });

  it('drops incompatible attribute ids when root changes', () => {
    expect(
      filterCompatibleAttributeIds(['attr-1', 'attr-2'], [
        attributes[1]!,
      ]),
    ).toEqual(['attr-2']);
  });
});
