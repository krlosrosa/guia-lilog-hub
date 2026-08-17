import { redirect } from 'next/navigation';

import {
  getMarketingAgentByKeyOrNotFound,
  getOnboardingReview,
} from '~/actions/marketing-campaigns.actions';
import { OnboardingReviewPageClient } from '~/components/features/marketing-campaigns/onboarding-review-page-client';

type PageProps = {
  params: Promise<{ agentKey: string }>;
  searchParams: Promise<{ session?: string }>;
};

export default async function AgentOnboardingReviewPage({
  params,
  searchParams,
}: PageProps) {
  const { agentKey } = await params;
  const { session } = await searchParams;

  if (!session) {
    redirect(`/campanhas/agentes/${agentKey}/onboarding`);
  }

  const agent = await getMarketingAgentByKeyOrNotFound(agentKey);
  const review = await getOnboardingReview(session);

  return (
    <OnboardingReviewPageClient agent={agent} sessionId={session} review={review} />
  );
}
