'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';
import { useEffect } from 'react';

import { CampaignHistoryList } from '~/components/features/marketing-campaigns/campaign-history-list';
import { Button } from '~/components/ui/button';
import type { MarketingCampaignsListPageData } from '~/features/marketing-campaigns/marketing-campaigns.types';
import { track } from '~/lib/analytics/track';

type MarketingCampaignsListViewProps = MarketingCampaignsListPageData;

export function MarketingCampaignsListView({
  campaigns,
  agentsById,
}: MarketingCampaignsListViewProps) {
  useEffect(() => {
    track('franchisee_campaign_list_viewed', {});
  }, []);

  return (
    <div className="space-y-8" data-testid="marketing-campaigns-list-view">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Campanhas de Marketing</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Escolha um agente e crie posts, stories e reels com IA.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="min-h-[44px]">
            <Link href="/campanhas/perfil-marca">Perfil de marca</Link>
          </Button>
          <Button asChild className="min-h-[44px]">
            <Link href="/campanhas/catalogo">
              <Plus aria-hidden="true" />
              Criar conteúdo
            </Link>
          </Button>
        </div>
      </div>

      <CampaignHistoryList campaigns={campaigns} agentsById={agentsById} />
    </div>
  );
}
