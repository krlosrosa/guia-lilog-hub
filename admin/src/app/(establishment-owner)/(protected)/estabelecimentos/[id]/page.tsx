import { notFound } from 'next/navigation';

import { getEstablishment } from '~/actions/establishments.actions';
import { EstablishmentEditor } from '~/features/establishment-owner/establishment-tabs/establishment-editor';
import { buildPublicEstablishmentPreviewUrl } from '~/features/establishment-owner/establishment-tabs/establishment-editor.helpers';
import {
  fetchPublicCities,
  getResolvedCityContextId,
} from '~/lib/city-context';

type PageProps = {
  params: Promise<{ id: string }>;
};

function buildSlugPrefix(hostname: string | null, citySlug: string): string {
  if (hostname) {
    return `${hostname}/e/`;
  }

  return `${citySlug}.guia.app/e/`;
}

async function resolveCityContext(): Promise<{
  cityName: string;
  stateCode: string;
  slugPrefix: string;
  hostname: string | null;
}> {
  const cityId = await getResolvedCityContextId();
  if (!cityId) {
    return {
      cityName: 'sua cidade',
      stateCode: '',
      slugPrefix: 'guia.app/e/',
      hostname: null,
    };
  }

  const cities = await fetchPublicCities();
  const city = cities.find((item) => item.id === cityId);
  if (!city) {
    return {
      cityName: 'sua cidade',
      stateCode: '',
      slugPrefix: 'guia.app/e/',
      hostname: null,
    };
  }

  return {
    cityName: city.name,
    stateCode: city.stateCode,
    slugPrefix: buildSlugPrefix(city.hostname, city.slug),
    hostname: city.hostname,
  };
}

export default async function EstabelecimentoEditorPage({ params }: PageProps) {
  const { id } = await params;
  const [establishment, city] = await Promise.all([
    getEstablishment(id),
    resolveCityContext(),
  ]);

  if (!establishment) {
    notFound();
  }

  return (
    <EstablishmentEditor
      initialEstablishment={establishment}
      cityName={city.cityName}
      stateCode={city.stateCode}
      slugPrefix={city.slugPrefix}
      publicPreviewUrl={buildPublicEstablishmentPreviewUrl({
        hostname: city.hostname,
        establishmentId: establishment.id,
      })}
    />
  );
}
