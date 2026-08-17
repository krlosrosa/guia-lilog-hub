import type { GuideCategorySuggestionDto } from '~/features/guide-assistant/guide-assistant.types';

import { GuideCategorySuggestionChips } from './guide-category-suggestion-chips';

type GuideAssistantFallbackMessageProps = {
  text: string;
  cityName: string;
  categories?: GuideCategorySuggestionDto[];
};

export function GuideAssistantFallbackMessage({
  text,
  cityName,
  categories = [],
}: GuideAssistantFallbackMessageProps) {
  return (
    <div
      data-component="GuideAssistantFallbackMessage"
      data-testid="guide-assistant-fallback-message"
    >
      <p className="mb-3 whitespace-pre-wrap">{text}</p>
      {categories.length > 0 ? (
        <>
          <p className="mb-2 text-muted-foreground">
            Categorias com estabelecimentos em {cityName}:
          </p>
          <GuideCategorySuggestionChips categories={categories} />
          <p className="mt-3 text-xs text-muted-foreground">
            Reformule sua pergunta ou escolha uma categoria acima.
          </p>
        </>
      ) : null}
    </div>
  );
}
