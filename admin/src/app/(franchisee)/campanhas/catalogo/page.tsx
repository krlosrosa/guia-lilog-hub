import { listMarketingAgents } from '~/actions/marketing-campaigns.actions';
import { MarketingCatalogView } from '~/components/features/marketing-campaigns/marketing-catalog-view';

export default async function CampanhasCatalogoPage() {
  const agents = await listMarketingAgents();
  return <MarketingCatalogView agents={agents} />;
}
