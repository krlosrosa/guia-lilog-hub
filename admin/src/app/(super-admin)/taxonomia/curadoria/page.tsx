import { Suspense } from 'react';

import { listCities } from '~/actions/cities.actions';
import {
  getCurationStats,
  listCurationEstablishments,
} from '~/actions/taxonomy/semantic-curation.actions';
import { TaxonomyCurationView } from '~/features/taxonomy/components/taxonomy-curation-view';
import { TaxonomyShell } from '~/features/taxonomy/components/taxonomy-shell';
import type { CurationPriority } from '~/features/taxonomy/taxonomy.types';

type CuradoriaPageProps = {
  searchParams: Promise<{
    page?: string;
    search?: string;
    cityId?: string;
    priority?: string;
  }>;
};

const VALID_PRIORITIES = new Set<CurationPriority>([
  'low-confidence',
  'unclassified',
  'stale',
  'curated',
]);

export default async function CuradoriaPage({ searchParams }: CuradoriaPageProps) {
  const params = await searchParams;
  const page = Number(params.page ?? '1') || 1;
  const search = params.search?.trim();
  const cityId = params.cityId?.trim();
  const priority = VALID_PRIORITIES.has(params.priority as CurationPriority)
    ? (params.priority as CurationPriority)
    : undefined;

  const [listResult, stats, citiesResult] = await Promise.all([
    listCurationEstablishments({
      page,
      limit: 20,
      search: search || undefined,
      cityId: cityId || undefined,
      priority,
    }),
    getCurationStats(),
    listCities({ limit: 100, isActive: true }),
  ]);

  const cities = citiesResult.data.map((city) => ({
    id: city.id,
    label: `${city.name} — ${city.stateCode}`,
  }));

  return (
    <TaxonomyShell>
      <Suspense fallback={null}>
        <TaxonomyCurationView
          items={listResult.data}
          stats={stats}
          cities={cities}
          page={listResult.meta.page}
          limit={listResult.meta.limit}
          total={listResult.meta.total}
          totalPages={listResult.meta.totalPages}
          search={search}
          cityId={cityId}
          priority={params.priority}
        />
      </Suspense>
    </TaxonomyShell>
  );
}
