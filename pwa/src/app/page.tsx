import { headers } from 'next/headers';

import { PwaShell } from '~/components/layout/PwaShell';
import { HomePageClient } from '~/components/home/HomePageClient';
import { CityNotFoundCard } from '~/components/ui/CityNotFoundCard';
import {
  BackendFetchError,
  findCityByHostname,
  listPublicEstablishments,
  type PublicEstablishmentDto,
} from '~/lib/establishments';

type HomePageContent =
  | { kind: 'city-not-found'; hostname: string }
  | { kind: 'backend-error'; hostname: string }
  | {
      kind: 'success';
      hostname: string;
      cityName: string;
      cityLabel: string;
      establishments: PublicEstablishmentDto[];
    };

async function loadHomePageContent(hostname: string): Promise<HomePageContent> {
  try {
    const cityResult = await findCityByHostname(hostname);

    if (!cityResult.found) {
      return { kind: 'city-not-found', hostname };
    }

    const establishments = await listPublicEstablishments({
      citySlug: cityResult.city.slug,
      limit: 12,
    });

    return {
      kind: 'success',
      hostname,
      cityName: cityResult.city.name,
      cityLabel: `${cityResult.city.name}, ${cityResult.city.stateCode}`,
      establishments: establishments.data,
    };
  } catch (error) {
    if (error instanceof BackendFetchError) {
      return { kind: 'backend-error', hostname };
    }

    throw error;
  }
}

export default async function HomePage() {
  const headerList = await headers();
  const host =
    headerList.get('x-forwarded-host') ??
    headerList.get('host') ??
    'localhost';
  const hostname = host.split(':')[0]?.toLowerCase() ?? 'localhost';

  const content = await loadHomePageContent(hostname);

  if (content.kind === 'city-not-found' || content.kind === 'backend-error') {
    return (
      <PwaShell cityName="Guia Comercial" hostname={content.hostname} activeTab="home">
        <CityNotFoundCard hostname={content.hostname} />
      </PwaShell>
    );
  }

  return (
    <PwaShell
      cityName={content.cityName}
      hostname={content.hostname}
      hideHeader
      mainClassName="p-0"
      activeTab="home"
    >
      <HomePageClient
        cityLabel={content.cityLabel}
        establishments={content.establishments}
      />
    </PwaShell>
  );
}
