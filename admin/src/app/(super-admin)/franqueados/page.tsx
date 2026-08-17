import { Suspense } from 'react';

import { listCities } from '~/actions/cities.actions';
import { listFranchisees } from '~/actions/franchisees.actions';
import { AdminPage } from '~/components/layouts/admin-page';
import { AdminPageHeader } from '~/components/layouts/admin-page-header';
import {
  FranchiseeFilters,
  FranchiseeFiltersActions,
} from '~/features/franchisees/franchisee-filters';
import { FranchiseeStats } from '~/features/franchisees/franchisee-stats';
import { FranchiseeTable } from '~/features/franchisees/franchisee-table';

type FranqueadosPageProps = {
  searchParams: Promise<{
    page?: string;
    search?: string;
    cityId?: string;
    isActive?: string;
  }>;
};

export default async function FranqueadosPage({
  searchParams,
}: FranqueadosPageProps) {
  const params = await searchParams;
  const page = Number(params.page ?? '1') || 1;
  const search = params.search?.trim();
  const cityId = params.cityId?.trim();
  const isActive =
    params.isActive === 'true'
      ? true
      : params.isActive === 'false'
        ? false
        : undefined;

  const [result, citiesResult] = await Promise.all([
    listFranchisees({
      page,
      limit: 20,
      search: search || undefined,
      cityId: cityId || undefined,
      isActive,
    }),
    listCities({ page: 1, limit: 100, isActive: true }),
  ]);

  const hasFilters = Boolean(search || cityId || params.isActive);

  return (
    <AdminPage>
      <AdminPageHeader
        title="Franqueados"
        description="Operadores regionais vinculados às cidades da plataforma."
        actions={<FranchiseeFiltersActions />}
      />

      <FranchiseeStats
        franchisees={result.data}
        total={result.meta.total}
        hasFilters={hasFilters}
      />

      <Suspense fallback={null}>
        <FranchiseeFilters
          cities={citiesResult.data}
          initialSearch={search}
          initialCityId={cityId}
          initialIsActive={params.isActive}
        />
      </Suspense>

      <FranchiseeTable
        franchisees={result.data}
        page={result.meta.page}
        limit={result.meta.limit}
        total={result.meta.total}
        totalPages={result.meta.totalPages}
        search={search}
        cityId={cityId}
        isActive={params.isActive}
      />
    </AdminPage>
  );
}
