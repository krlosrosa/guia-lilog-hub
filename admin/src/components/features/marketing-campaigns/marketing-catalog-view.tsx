'use client';

import Link from 'next/link';
import { useEffect } from 'react';

import { MarketingAgentCatalogGrid } from '~/components/features/marketing-campaigns/marketing-agent-catalog-grid';
import type { MarketingAgentDto } from '~/features/marketing-campaigns/marketing-campaigns.types';
import { track } from '~/lib/analytics/track';

type MarketingCatalogViewProps = {
  agents: MarketingAgentDto[];
};

export function MarketingCatalogView({ agents }: MarketingCatalogViewProps) {
  useEffect(() => {
    track('franchisee_agent_catalog_viewed', {});
  }, []);

  return (
    <div className="space-y-8" data-testid="marketing-catalog-view">
      <div>
        <Link href="/campanhas" className="text-xs text-muted-foreground hover:text-foreground">
          ← Voltar ao histórico
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">O que você quer criar?</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Escolha um agente especializado. Cada um tem briefing e formato de saída próprios.
        </p>
      </div>

      <MarketingAgentCatalogGrid agents={agents} />

      <p className="text-xs text-muted-foreground">
        Os agentes são configurados pela plataforma. Novos tipos podem aparecer aqui sem
        atualização do app.
      </p>
    </div>
  );
}
