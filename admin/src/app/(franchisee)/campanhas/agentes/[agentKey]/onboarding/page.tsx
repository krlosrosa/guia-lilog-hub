import Link from 'next/link';

import { getMarketingAgentByKeyOrNotFound } from '~/actions/marketing-campaigns.actions';
import { AgentOnboardingPageClient } from '~/components/features/marketing-campaigns/agent-onboarding-page-client';

type PageProps = {
  params: Promise<{ agentKey: string }>;
  searchParams: Promise<{ session?: string }>;
};

export default async function AgentOnboardingPage({ params, searchParams }: PageProps) {
  const { agentKey } = await params;
  const { session } = await searchParams;
  const agent = await getMarketingAgentByKeyOrNotFound(agentKey);

  return (
    <div className="space-y-6">
      <Link
        href="/campanhas/catalogo"
        className="text-xs text-muted-foreground hover:text-foreground"
      >
        ← Voltar ao catálogo
      </Link>
      <AgentOnboardingPageClient
        agent={agent}
        sessionId={session ?? null}
        maxQuestions={4}
      />
    </div>
  );
}
