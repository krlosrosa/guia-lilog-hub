'use client';

import type { MarketingAgentDto } from '~/features/marketing-campaigns/marketing-campaigns.types';
import { MarketingAgentCatalogCard } from '~/components/features/marketing-campaigns/marketing-agent-catalog-card';

type MarketingAgentCatalogGridProps = {
  agents: MarketingAgentDto[];
};

export function MarketingAgentCatalogGrid({ agents }: MarketingAgentCatalogGridProps) {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      data-component="MarketingAgentCatalogGrid"
      data-testid="marketing-agent-catalog-grid"
    >
      {agents.map((agent) => (
        <MarketingAgentCatalogCard key={agent.id} agent={agent} />
      ))}
    </div>
  );
}
