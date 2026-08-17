'use client';

import { TextCopyButton } from '~/components/features/marketing-campaigns/text-copy-button';
import { Badge } from '~/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import {
  buildCopyTextFromVariation,
} from '~/features/marketing-campaigns/marketing-campaigns.helpers';
import type { TextVariation } from '~/features/marketing-campaigns/marketing-campaigns.types';

type PostTextVariationCardsProps = {
  variations: TextVariation[];
  postTypeLabel?: string;
};

export function PostTextVariationCards({
  variations,
  postTypeLabel,
}: PostTextVariationCardsProps) {
  if (variations.length === 0) {
    return null;
  }

  return (
    <section
      className="space-y-4"
      data-component="PostTextVariationCards"
      data-testid="post-text-variation-cards"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Variações de texto
      </h2>
      <div className="grid gap-4">
        {variations.map((variation, index) => {
          const copyText = buildCopyTextFromVariation(variation);

          return (
            <Card key={`variation-${index}`}>
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                <div className="space-y-1">
                  <CardTitle className="text-base">
                    Variação {index + 1}
                  </CardTitle>
                  {postTypeLabel ? (
                    <Badge variant="secondary">{postTypeLabel}</Badge>
                  ) : null}
                </div>
                <TextCopyButton
                  value={copyText}
                  ariaLabel={`Copiar variação ${index + 1}`}
                />
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p>{variation.caption}</p>
                {variation.cta ? (
                  <p className="font-medium text-foreground">{variation.cta}</p>
                ) : null}
                {variation.hashtags.length ? (
                  <p className="text-blue-700">{variation.hashtags.join(' ')}</p>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
