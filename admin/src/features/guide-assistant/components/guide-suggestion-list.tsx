import type { GuideEstablishmentSuggestionDto } from '~/features/guide-assistant/guide-assistant.types';

import { GuideSuggestionListItem } from './guide-suggestion-list-item';

type GuideSuggestionListProps = {
  suggestions: GuideEstablishmentSuggestionDto[];
};

export function GuideSuggestionList({ suggestions }: GuideSuggestionListProps) {
  if (suggestions.length === 0) {
    return null;
  }

  return (
    <ol
      className="space-y-2 text-sm"
      data-component="GuideSuggestionList"
      data-testid="guide-suggestion-list"
    >
      {suggestions.map((suggestion, index) => (
        <GuideSuggestionListItem
          key={suggestion.establishmentId}
          index={index}
          suggestion={suggestion}
        />
      ))}
    </ol>
  );
}
