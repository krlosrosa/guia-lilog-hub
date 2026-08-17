'use client';

import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { deleteMarketingCampaign } from '~/actions/marketing-campaigns.actions';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import {
  formatCampaignStatusLabel,
  formatPostTypeLabel,
} from '~/features/marketing-campaigns/marketing-campaigns.helpers';
import type {
  MarketingAgentDto,
  MarketingCampaignListItemDto,
} from '~/features/marketing-campaigns/marketing-campaigns.types';

type CampaignListCardProps = {
  campaign: MarketingCampaignListItemDto;
  agent?: MarketingAgentDto;
};

export function CampaignListCard({ campaign, agent }: CampaignListCardProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    setError(null);
    startTransition(async () => {
      const result = await deleteMarketingCampaign(campaign.id);
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      router.refresh();
    });
  };

  const agentKey = agent?.key ?? 'POST_FEED';

  return (
    <Card data-component="CampaignListCard" data-testid="campaign-list-card">
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle className="text-base">{campaign.title}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {agent?.displayName ?? 'Agente'} ·{' '}
            {new Date(campaign.createdAt).toLocaleDateString('pt-BR')}
          </p>
        </div>
        <Badge variant={campaign.status === 'GENERATED' ? 'default' : 'secondary'}>
          {formatCampaignStatusLabel(campaign.status)}
        </Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {campaign.concept
            ? campaign.concept
            : `Peça ${formatPostTypeLabel(agent?.key.includes('STORIES') ? 'STORIES' : 'FEED')}`}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="min-h-[44px]">
            <Link href={`/campanhas/agentes/${agentKey}/conteudo/${campaign.id}`}>
              {campaign.status === 'DRAFT' ? 'Retomar' : 'Abrir'}
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-[44px] text-destructive hover:text-destructive"
            onClick={handleDelete}
            disabled={isPending}
            aria-label={`Excluir campanha ${campaign.title}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Excluir
          </Button>
        </div>
        {error ? <p className="w-full text-sm text-destructive">{error}</p> : null}
      </CardContent>
    </Card>
  );
}
