import {
  getBrandProfile,
  getMarketingAgentByKeyOrNotFound,
  getMarketingCampaignByIdOrNotFound,
} from '~/actions/marketing-campaigns.actions';
import { CampaignContentView } from '~/components/features/marketing-campaigns/campaign-content-view';

type PageProps = {
  params: Promise<{ agentKey: string; id: string }>;
};

export default async function CampaignContentPage({ params }: PageProps) {
  const { agentKey, id } = await params;
  const [agent, campaign, brandProfile] = await Promise.all([
    getMarketingAgentByKeyOrNotFound(agentKey),
    getMarketingCampaignByIdOrNotFound(id),
    getBrandProfile(),
  ]);

  return (
    <CampaignContentView
      agent={agent}
      campaign={campaign}
      paletteColors={brandProfile?.palette.colors ?? []}
    />
  );
}
