'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { retryPostImageGeneration } from '~/actions/marketing-campaigns.actions';
import { GeneratedImageGallery } from '~/components/features/marketing-campaigns/generated-image-gallery';
import { PostTextVariationCards } from '~/components/features/marketing-campaigns/post-text-variation-cards';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
  extractVariationsFromPayload,
  formatPostTypeLabel,
} from '~/features/marketing-campaigns/marketing-campaigns.helpers';
import type {
  MarketingAgentDto,
  MarketingCampaignDetailDto,
} from '~/features/marketing-campaigns/marketing-campaigns.types';
import { track } from '~/lib/analytics/track';

type CampaignContentViewProps = {
  agent: MarketingAgentDto;
  campaign: MarketingCampaignDetailDto;
  paletteColors: string[];
};

export function CampaignContentView({
  agent,
  campaign,
  paletteColors,
}: CampaignContentViewProps) {
  const router = useRouter();
  const [retryingPostId, setRetryingPostId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const handleRetry = (postId: string) => {
    setError(null);
    setRetryingPostId(postId);
    startTransition(async () => {
      const result = await retryPostImageGeneration(postId);
      setRetryingPostId(null);

      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      track('franchisee_image_generation_retried', { agent_key: agent.key });
      router.refresh();
    });
  };

  return (
    <div className="space-y-8" data-testid="campaign-content-view">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/campanhas" className="text-xs text-muted-foreground hover:text-foreground">
            ← Voltar ao histórico
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">{campaign.title}</h1>
          {campaign.concept ? (
            <p className="mt-2 text-sm text-muted-foreground">{campaign.concept}</p>
          ) : null}
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {campaign.posts.map((post) => {
        const variations = extractVariationsFromPayload(post.payload);

        return (
          <section key={post.id} className="space-y-6 rounded-xl border border-border p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge>{formatPostTypeLabel(post.type)}</Badge>
              <Button asChild variant="outline" className="min-h-[44px]">
                <Link href={`/campanhas/agentes/${agent.key}/conteudo/${post.id}/refinar`}>
                  Refinar peça
                </Link>
              </Button>
            </div>

            <PostTextVariationCards
              variations={variations}
              postTypeLabel={formatPostTypeLabel(post.type)}
            />

            <div className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Imagens
              </h2>
              <GeneratedImageGallery
                postId={post.id}
                initialStatus={post.imageStatus as 'PENDING' | 'READY' | 'FAILED'}
                initialImages={post.images}
                paletteColors={paletteColors}
                onRetry={() => handleRetry(post.id)}
                isRetrying={retryingPostId === post.id}
              />
            </div>
          </section>
        );
      })}
    </div>
  );
}
