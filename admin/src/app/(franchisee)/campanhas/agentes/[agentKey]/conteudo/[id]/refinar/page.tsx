import { getCampaignRefinementPageData } from '~/actions/marketing-campaigns.actions';
import { CampaignRefineView } from '~/components/features/marketing-campaigns/campaign-refine-view';

type PageProps = {
  params: Promise<{ agentKey: string; id: string }>;
};

export default async function CampaignRefinementPage({ params }: PageProps) {
  const { id: postId } = await params;
  const pageData = await getCampaignRefinementPageData(postId);

  return (
    <CampaignRefineView
      agent={pageData.agent}
      post={pageData.post}
      campaignTitle={pageData.campaignTitle}
      campaignId={pageData.campaignId}
    />
  );
}
