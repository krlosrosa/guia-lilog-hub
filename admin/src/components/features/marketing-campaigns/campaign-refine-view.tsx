'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { MarketingRefinementPanel } from '~/components/features/marketing-campaigns/marketing-refinement-panel';
import { PostTextVariationCards } from '~/components/features/marketing-campaigns/post-text-variation-cards';
import {
  extractVariationsFromPayload,
  formatPostTypeLabel,
} from '~/features/marketing-campaigns/marketing-campaigns.helpers';
import type {
  CampaignPostDetailDto,
  MarketingAgentDto,
} from '~/features/marketing-campaigns/marketing-campaigns.types';

type CampaignRefineViewProps = {
  agent: MarketingAgentDto;
  post: CampaignPostDetailDto;
  campaignId: string;
  campaignTitle: string;
};

export function CampaignRefineView({
  agent,
  post,
  campaignId,
  campaignTitle,
}: CampaignRefineViewProps) {
  const router = useRouter();

  return (
    <div data-testid="campaign-refine-view" className="space-y-8">
      <div>
        <Link
          href={`/campanhas/agentes/${agent.key}/conteudo/${campaignId}`}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          ← Voltar ao conteúdo
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">{campaignTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Refinamento · {formatPostTypeLabel(post.type)}
        </p>
      </div>

      <PostTextVariationCards
        variations={extractVariationsFromPayload(post.payload)}
        postTypeLabel={formatPostTypeLabel(post.type)}
      />

      <MarketingRefinementPanel
        postId={post.id}
        agentKey={agent.key}
        versions={post.versions}
        onRefined={() => router.refresh()}
      />
    </div>
  );
}
