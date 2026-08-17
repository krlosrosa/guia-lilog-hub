import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import { EstablishmentActionBar } from '~/components/establishment/EstablishmentActionBar';
import { EstablishmentDetailPanel } from '~/components/establishment/EstablishmentDetailPanel';
import { EstablishmentHero } from '~/components/establishment/EstablishmentHero';
import { PwaShell } from '~/components/layout/PwaShell';
import { CityNotFoundCard } from '~/components/ui/CityNotFoundCard';
import {
  BackendFetchError,
  findCityByHostname,
  getPublicEstablishment,
  type PublicEstablishmentDetailDto,
} from '~/lib/establishments';

interface EstablishmentPageProps {
  params: Promise<{ id: string }>;
}

type EstablishmentPageData =
  | { kind: 'city-not-found'; hostname: string }
  | { kind: 'backend-unavailable'; hostname: string }
  | {
      kind: 'ready';
      hostname: string;
      cityName: string;
      stateCode: string;
      establishment: PublicEstablishmentDetailDto;
    };

async function loadEstablishmentPageData(
  hostname: string,
  establishmentId: string,
): Promise<EstablishmentPageData> {
  try {
    const cityResult = await findCityByHostname(hostname);

    if (!cityResult.found) {
      return { kind: 'city-not-found', hostname };
    }

    const establishmentResult = await getPublicEstablishment({
      citySlug: cityResult.city.slug,
      establishmentId,
    });

    if (!establishmentResult.found) {
      notFound();
    }

    return {
      kind: 'ready',
      hostname,
      cityName: cityResult.city.name,
      stateCode: cityResult.city.stateCode,
      establishment: establishmentResult.establishment,
    };
  } catch (error) {
    if (error instanceof BackendFetchError) {
      return { kind: 'backend-unavailable', hostname };
    }

    throw error;
  }
}

export default async function EstablishmentPage({ params }: EstablishmentPageProps) {
  const { id } = await params;
  const headerList = await headers();
  const host =
    headerList.get('x-forwarded-host') ??
    headerList.get('host') ??
    'localhost';
  const hostname = host.split(':')[0]?.toLowerCase() ?? 'localhost';
  const data = await loadEstablishmentPageData(hostname, id);

  if (data.kind === 'city-not-found' || data.kind === 'backend-unavailable') {
    return (
      <PwaShell cityName="Guia Comercial" hostname={data.hostname} activeTab="home">
        <CityNotFoundCard hostname={data.hostname} />
      </PwaShell>
    );
  }

  const cityLabel = `${data.cityName}, ${data.stateCode}`;

  return (
    <PwaShell
      cityName={data.cityName}
      hostname={data.hostname}
      activeTab="home"
      mainClassName="p-0 pb-28"
      hideHeader
    >
      <EstablishmentHero
        establishment={data.establishment}
        cityLabel={cityLabel}
      />
      <div className="establishment-content-panel px-4 pt-5">
        <EstablishmentDetailPanel establishment={data.establishment} />
      </div>
      <EstablishmentActionBar establishment={data.establishment} />
    </PwaShell>
  );
}
