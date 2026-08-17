import { listAvailableCitiesForFranchiseeCreate } from '~/actions/franchisees.actions';
import { FranchiseeCreateForm } from '~/features/franchisees/franchisee-create-form';

export default async function NovoFranqueadoPage() {
  const cities = await listAvailableCitiesForFranchiseeCreate();

  return <FranchiseeCreateForm cities={cities} />;
}
