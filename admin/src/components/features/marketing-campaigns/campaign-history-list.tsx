'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';

import { CampaignListCard } from '~/components/features/marketing-campaigns/campaign-list-card';
import { Button } from '~/components/ui/button';
import type {
  MarketingAgentDto,
  PaginatedMarketingCampaigns,
} from '~/features/marketing-campaigns/marketing-campaigns.types';

type CampaignHistoryListProps = {
  campaigns: PaginatedMarketingCampaigns;
  agentsById: Record<string, MarketingAgentDto>;
};

export function CampaignHistoryList({
  campaigns,
  agentsById,
}: CampaignHistoryListProps) {

  if (campaigns.data.length === 0) {
    return (
      <div
        className="rounded-xl border border-dashed border-border bg-card p-10 text-center"
        data-testid="campaign-history-empty"
      >
        <h2 className="text-lg font-semibold">Nenhuma campanha ainda</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Escolha um agente no catálogo e crie seu primeiro conteúdo com IA.
        </p>
        <Button asChild className="mt-6 min-h-[44px]">
          <Link href="/campanhas/catalogo">
            <Plus aria-hidden="true" />
            Criar conteúdo
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-component="CampaignHistoryList" data-testid="campaign-history-list">
      {campaigns.data.map((campaign) => (
        <CampaignListCard
          key={campaign.id}
          campaign={campaign}
          agent={agentsById[campaign.agentId]}
        />
      ))}
    </div>
  );
}
