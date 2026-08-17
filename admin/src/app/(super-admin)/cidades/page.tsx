import { Suspense } from 'react';

import { listCities } from '~/actions/cities.actions';
import { AdminPage } from '~/components/layouts/admin-page';
import { AdminPageHeader } from '~/components/layouts/admin-page-header';
import {
  CityFilters,
  CityFiltersActions,
} from '~/features/cities/city-filters';
import { CityStats } from '~/features/cities/city-stats';
import { CityTable } from '~/features/cities/city-table';

type CidadesPageProps = {
  searchParams: Promise<{
    page?: string;
    search?: string;
    stateCode?: string;
    isActive?: string;
  }>;
};

export default async function CidadesPage({ searchParams }: CidadesPageProps) {
  const params = await searchParams;
  const page = Number(params.page ?? '1') || 1;
  const search = params.search?.trim();
  const stateCode = params.stateCode?.trim();
  const isActive =
    params.isActive === 'true'
      ? true
      : params.isActive === 'false'
        ? false
        : undefined;

  const result = await listCities({
    page,
    limit: 20,
    search: search || undefined,
    stateCode: stateCode || undefined,
    isActive,
  });

  const hasFilters = Boolean(search || stateCode || params.isActive);

  return (
    <AdminPage>
      <AdminPageHeader
        title="Cidades"
        description="Localidades cadastradas para vínculo futuro de estabelecimentos e franquias."
        actions={<CityFiltersActions />}
      />

      <CityStats
        cities={result.data}
        total={result.meta.total}
        hasFilters={hasFilters}
      />

      <Suspense fallback={null}>
        <CityFilters
          initialSearch={search}
          initialStateCode={stateCode}
          initialIsActive={params.isActive}
        />
      </Suspense>

      <CityTable
        cities={result.data}
        page={result.meta.page}
        limit={result.meta.limit}
        total={result.meta.total}
        totalPages={result.meta.totalPages}
        search={search}
        stateCode={stateCode}
        isActive={params.isActive}
      />
    </AdminPage>
  );
}
