import type {
  AttributeOption,
  CategoryOption,
} from '~/features/establishment-owner/establishment.types';

export function listRootCategories(categories: CategoryOption[]): CategoryOption[] {
  return categories.filter((category) => category.parentId === null);
}

export function listSubcategories(
  categories: CategoryOption[],
  rootCategoryId: string,
): CategoryOption[] {
  return categories.filter((category) => category.parentId === rootCategoryId);
}

export function rootHasSubcategories(
  categories: CategoryOption[],
  rootCategoryId: string,
): boolean {
  return listSubcategories(categories, rootCategoryId).length > 0;
}

export function getEffectiveCategoryId(
  categoryId: string,
  subcategoryId: string | null,
): string {
  return subcategoryId ?? categoryId;
}

export function filterAttributesForSelection(
  attributes: AttributeOption[],
  categoryId: string,
  subcategoryId: string | null,
): AttributeOption[] {
  const effectiveId = getEffectiveCategoryId(categoryId, subcategoryId);
  return attributes.filter((attribute) =>
    attribute.categoryIds.includes(effectiveId),
  );
}

export function filterCompatibleAttributeIds(
  attributeIds: string[],
  availableAttributes: AttributeOption[],
): string[] {
  const allowed = new Set(availableAttributes.map((attribute) => attribute.id));
  return attributeIds.filter((id) => allowed.has(id));
}

export function resolveInitialTaxonomySelection(input: {
  categoryId: string | null;
  subcategoryId: string | null;
}): {
  categoryId: string;
  subcategoryId: string | null;
  attributeIds: string[];
} {
  return {
    categoryId: input.categoryId ?? '',
    subcategoryId: input.subcategoryId,
    attributeIds: [],
  };
}
