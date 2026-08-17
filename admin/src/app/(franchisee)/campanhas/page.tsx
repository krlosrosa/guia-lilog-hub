import { prefetchMarketingCampaignsListPage } from '~/actions/marketing-campaigns.actions';
import { MarketingCampaignsListView } from '~/components/features/marketing-campaigns/marketing-campaigns-list-view';

export default async function CampanhasPage() {
  const pageData = await prefetchMarketingCampaignsListPage();
  return <MarketingCampaignsListView {...pageData} />;
}
