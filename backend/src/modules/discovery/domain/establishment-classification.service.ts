import type {
  EffectiveAttributeForCategoryRow,
  EffectiveCategoryTreeRow,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import {
  ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
  ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
  ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
  type EstablishmentClassificationFailureReason,
} from '~/modules/establishments/domain/establishment-reason-codes';

export type ClassificationSelectionInput = {
  categoryId: string;
  subcategoryId: string | null;
  attributeIds: string[];
};

export type ClassificationResolution =
  | { valid: true; leafCategoryId: string; attributeIds: string[] }
  | { valid: false; reason: EstablishmentClassificationFailureReason };

export class EstablishmentClassificationService {
  static resolve(
    categories: EffectiveCategoryTreeRow[],
    attributes: EffectiveAttributeForCategoryRow[],
    input: ClassificationSelectionInput,
  ): ClassificationResolution {
    const root = categories.find(
      (category) => category.id === input.categoryId && category.parentId === null,
    );

    if (!root) {
      return { valid: false, reason: ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON };
    }

    const children = categories.filter(
      (category) => category.parentId === input.categoryId,
    );

    if (children.length > 0 && !input.subcategoryId) {
      return {
        valid: false,
        reason: ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
      };
    }

    let leafCategoryId = root.id;

    if (input.subcategoryId) {
      const subcategory = children.find(
        (category) => category.id === input.subcategoryId,
      );

      if (!subcategory) {
        return {
          valid: false,
          reason: ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
        };
      }

      leafCategoryId = subcategory.id;
    }

    const uniqueAttributeIds = [...new Set(input.attributeIds)];
    const allowedAttributes = attributes.filter((attribute) =>
      attribute.categoryIds.includes(leafCategoryId),
    );
    const allowedAttributeIds = new Set(allowedAttributes.map((item) => item.id));

    for (const attributeId of uniqueAttributeIds) {
      if (!allowedAttributeIds.has(attributeId)) {
        return {
          valid: false,
          reason: ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
        };
      }
    }

    return {
      valid: true,
      leafCategoryId,
      attributeIds: uniqueAttributeIds,
    };
  }
}
