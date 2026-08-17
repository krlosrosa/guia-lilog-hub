import { prefetchFranchiseeClientsPage } from '~/actions/franchisee-billing.actions';
import { FranchiseeClientsView } from '~/components/features/franchise-billing/FranchiseeClientsView';

export default async function FranchiseeClientsPage() {
  const pageData = await prefetchFranchiseeClientsPage();

  return <FranchiseeClientsView {...pageData} />;
}
