import type { TaxonomySuggestion } from '~/features/establishment-owner/ai-suggestion/ai-suggestion.types';
import type { EstablishmentTaxonomyOptions } from '~/features/establishment-owner/establishment.types';
import type { BusinessHoursEditorState } from '~/features/establishment-owner/establishment-tabs/business-hours.helpers';
import { parseBusinessHoursToEditorState } from '~/features/establishment-owner/establishment-tabs/business-hours.helpers';

export function applyTaxonomySuggestionToSelection(
  suggestion: TaxonomySuggestion,
  options: EstablishmentTaxonomyOptions,
): {
  categoryId: string;
  subcategoryId: string | null;
  attributeIds: string[];
} | null {
  if (!suggestion.categoryId) {
    return null;
  }

  const categoryExists = options.categories.some(
    (category) => category.id === suggestion.categoryId,
  );
  if (!categoryExists) {
    return null;
  }

  let subcategoryId = suggestion.subcategoryId;
  if (
    subcategoryId &&
    !options.categories.some((category) => category.id === subcategoryId)
  ) {
    subcategoryId = null;
  }

  const leafCategoryId = subcategoryId ?? suggestion.categoryId;
  const attributeIds = suggestion.attributes
    .map((attribute) => attribute.id)
    .filter((id) =>
      options.attributes.some(
        (option) =>
          option.id === id && option.categoryIds.includes(leafCategoryId),
      ),
    );

  return {
    categoryId: suggestion.categoryId,
    subcategoryId,
    attributeIds,
  };
}

export function applyHoursSuggestionToEditorState(
  businessHours: Parameters<typeof parseBusinessHoursToEditorState>[0],
): BusinessHoursEditorState {
  return parseBusinessHoursToEditorState(businessHours);
}
