'use client';

import type { TaxonomySuggestion } from '~/features/establishment-owner/ai-suggestion/ai-suggestion.types';

type TaxonomySuggestionPreviewProps = {
  suggestion: TaxonomySuggestion;
};

export function TaxonomySuggestionPreview({
  suggestion,
}: TaxonomySuggestionPreviewProps) {
  return (
    <div
      className="space-y-3 rounded-lg border border-border bg-muted/30 p-4 text-sm"
      data-testid="ai-taxonomy-preview"
    >
      <div>
        <p className="font-medium text-foreground">Categoria</p>
        <p className="text-muted-foreground">
          {suggestion.categoryName ?? 'Nenhuma categoria sugerida'}
        </p>
      </div>
      {suggestion.subcategoryName ? (
        <div>
          <p className="font-medium text-foreground">Subcategoria</p>
          <p className="text-muted-foreground">{suggestion.subcategoryName}</p>
        </div>
      ) : null}
      <div>
        <p className="font-medium text-foreground">Atributos</p>
        {suggestion.attributes.length > 0 ? (
          <ul className="mt-1 list-inside list-disc text-muted-foreground">
            {suggestion.attributes.map((attribute) => (
              <li key={attribute.id}>{attribute.name}</li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">Nenhum atributo sugerido</p>
        )}
      </div>
    </div>
  );
}
