import { Badge } from '~/components/ui/badge';
import type { GuideCategorySuggestionDto } from '~/features/guide-assistant/guide-assistant.types';

type GuideCategorySuggestionChipsProps = {
  categories: GuideCategorySuggestionDto[];
};

export function GuideCategorySuggestionChips({
  categories,
}: GuideCategorySuggestionChipsProps) {
  if (categories.length === 0) {
    return null;
  }

  return (
    <div
      className="flex flex-wrap gap-2"
      data-component="GuideCategorySuggestionChips"
      data-testid="guide-category-chips"
    >
      {categories.map((category) => (
        <Badge
          key={category.categoryId}
          variant="outline"
          className="min-h-[32px] px-3 py-1.5 text-xs font-medium"
        >
          {category.name} ({category.establishmentCount})
        </Badge>
      ))}
    </div>
  );
}
