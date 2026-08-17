'use client';

import Link from 'next/link';

import type { MarketingAgentDto } from '~/features/marketing-campaigns/marketing-campaigns.types';
import { resolveAgentIconEmoji } from '~/features/marketing-campaigns/marketing-campaigns.helpers';
import { cn } from '~/lib/utils';

type MarketingAgentCatalogCardProps = {
  agent: MarketingAgentDto;
  className?: string;
};

export function MarketingAgentCatalogCard({
  agent,
  className,
}: MarketingAgentCatalogCardProps) {
  const icon = resolveAgentIconEmoji(agent.key, agent.icon);

  return (
    <Link
      href={`/campanhas/agentes/${agent.key}/onboarding`}
      className={cn(
        'group block rounded-xl border border-border bg-card p-5 transition hover:border-foreground/30 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
      data-component="MarketingAgentCatalogCard"
      data-testid={`marketing-agent-card-${agent.key}`}
      data-agent={agent.key}
    >
      <div
        className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-lg"
        aria-hidden="true"
      >
        {icon}
      </div>
      <h2 className="font-semibold text-foreground group-hover:text-foreground/80">
        {agent.displayName}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{agent.description}</p>
    </Link>
  );
}
