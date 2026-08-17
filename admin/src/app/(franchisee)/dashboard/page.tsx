import { getFranchiseeMe } from '~/actions/franchisees.actions';
import { FranchiseeDashboard } from '~/features/franchisees/franchisee-dashboard';

export default async function FranchiseeDashboardPage() {
  const profile = await getFranchiseeMe();

  return <FranchiseeDashboard profile={profile} />;
}
