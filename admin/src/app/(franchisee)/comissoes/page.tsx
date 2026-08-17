import { prefetchFranchiseeCommissionsPage } from '~/actions/franchisee-billing.actions';
import { FranchiseeCommissionsView } from '~/components/features/franchise-billing/FranchiseeCommissionsView';

export default async function FranchiseeCommissionsPage() {
  const pageData = await prefetchFranchiseeCommissionsPage();

  return <FranchiseeCommissionsView {...pageData} />;
}
