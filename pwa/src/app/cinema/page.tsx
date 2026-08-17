import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { CinemaPageClient } from '~/components/cinema/CinemaPageClient';
import { PwaShell } from '~/components/layout/PwaShell';
import { CityNotFoundCard } from '~/components/ui/CityNotFoundCard';
import {
  BackendFetchError,
  findCityByHostname,
} from '~/lib/establishments';
import { getPublicCinemaWeek } from '~/lib/cinema';

interface CinemaPageProps {
  searchParams: Promise<{ weekStart?: string }>;
}

type CinemaPageData =
  | { kind: 'city-not-found'; hostname: string }
  | { kind: 'backend-unavailable'; hostname: string }
  | {
      kind: 'ready';
      hostname: string;
      cityName: string;
      snapshot: NonNullable<Awaited<ReturnType<typeof getPublicCinemaWeek>>>;
    };

async function loadCinemaPageData(
  hostname: string,
  weekStart?: string,
): Promise<CinemaPageData> {
  try {
    const cityResult = await findCityByHostname(hostname);

    if (!cityResult.found) {
      return { kind: 'city-not-found', hostname };
    }

    const snapshot = await getPublicCinemaWeek({
      citySlug: cityResult.city.slug,
      weekStart,
    });

    if (!snapshot) {
      return { kind: 'backend-unavailable', hostname };
    }

    return {
      kind: 'ready',
      hostname,
      cityName: cityResult.city.name,
      snapshot,
    };
  } catch (error) {
    if (error instanceof BackendFetchError) {
      return { kind: 'backend-unavailable', hostname };
    }

    throw error;
  }
}

export default async function CinemaPage({ searchParams }: CinemaPageProps) {
  const headerList = await headers();
  const host =
    headerList.get('x-forwarded-host') ??
    headerList.get('host') ??
    'localhost';
  const hostname = host.split(':')[0]?.toLowerCase() ?? 'localhost';
  const { weekStart } = await searchParams;
  const data = await loadCinemaPageData(hostname, weekStart);

  if (data.kind === 'city-not-found' || data.kind === 'backend-unavailable') {
    return (
      <PwaShell cityName="Guia Comercial" hostname={data.hostname} activeTab="cinema">
        <CityNotFoundCard hostname={data.hostname} />
      </PwaShell>
    );
  }

  const firstNavigableWeek = data.snapshot.navigableWeeks[0];
  if (
    !weekStart &&
    data.snapshot.cinemas.length === 0 &&
    firstNavigableWeek
  ) {
    redirect(
      `/cinema?weekStart=${encodeURIComponent(firstNavigableWeek)}`,
    );
  }

  return (
    <PwaShell
      cityName={data.cityName}
      hostname={data.hostname}
      activeTab="cinema"
      mainClassName="p-0"
      headerClassName="border-neutral-800 bg-neutral-950 text-white"
    >
      <CinemaPageClient snapshot={data.snapshot} />
    </PwaShell>
  );
}
