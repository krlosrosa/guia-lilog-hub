import type { GuideEstablishmentSuggestionDto } from '~/features/guide-assistant/guide-assistant.types';

type GuideSuggestionListItemProps = {
  index: number;
  suggestion: GuideEstablishmentSuggestionDto;
};

export function GuideSuggestionListItem({
  index,
  suggestion,
}: GuideSuggestionListItemProps) {
  const neighborhoodLabel = suggestion.neighborhood
    ? ` — ${suggestion.neighborhood}`
    : '';

  return (
    <li
      data-component="GuideSuggestionListItem"
      data-testid={`guide-suggestion-item-${index}`}
    >
      <span className="font-medium">
        {index + 1}. {suggestion.name}
      </span>
      {neighborhoodLabel ? (
        <span className="text-muted-foreground">{neighborhoodLabel}</span>
      ) : null}
      <a
        href={suggestion.profileUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-0.5 block text-xs text-foreground underline underline-offset-2"
      >
        {suggestion.profileUrl}
      </a>
    </li>
  );
}
