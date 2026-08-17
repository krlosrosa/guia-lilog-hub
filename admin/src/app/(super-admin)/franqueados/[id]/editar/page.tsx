import {
  getFranchiseeByIdOrNotFound,
  listAvailableCitiesForFranchiseeLink,
} from '~/actions/franchisees.actions';
import { FranchiseeEditForm } from '~/features/franchisees/franchisee-edit-form';

type EditarFranqueadoPageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditarFranqueadoPage({
  params,
}: EditarFranqueadoPageProps) {
  const { id } = await params;
  const franchisee = await getFranchiseeByIdOrNotFound(id);
  const availableCities = await listAvailableCitiesForFranchiseeLink(
    franchisee.id,
    franchisee.cities.map((city) => city.cityId),
  );

  return (
    <FranchiseeEditForm
      franchisee={franchisee}
      availableCities={availableCities}
    />
  );
}
