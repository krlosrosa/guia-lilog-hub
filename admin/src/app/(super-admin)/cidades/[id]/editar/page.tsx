import { getCityByIdOrNotFound } from '~/actions/cities.actions';
import { CityForm } from '~/features/cities/city-form';

type EditarCidadePageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditarCidadePage({
  params,
}: EditarCidadePageProps) {
  const { id } = await params;
  const city = await getCityByIdOrNotFound(id);

  return <CityForm mode="edit" city={city} />;
}
