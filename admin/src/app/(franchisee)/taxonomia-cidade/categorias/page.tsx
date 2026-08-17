import { Suspense } from 'react';

import {
  listActiveCityCategoriesForSelect,
  listCityCategories,
} from '~/actions/taxonomy-city/categories.actions';
import { CityTaxonomyCategoriesView } from '~/features/taxonomy-city/components/city-taxonomy-categories-view';
import { FranchiseeTaxonomyShell } from '~/features/taxonomy-city/components/franchisee-taxonomy-shell';
import {
  loadCityTaxonomyPageContext,
  readCitySearchParam,
} from '~/features/taxonomy-city/load-city-taxonomy-context';

type CategoriasPageProps = {
  searchParams: Promise<{
    cidade?: string;
    page?: string;
    search?: string;
    isActive?: string;
    level?: string;
  }>;
};

export default async function CategoriasCidadePage({
  searchParams,
}: CategoriasPageProps) {
  const params = await searchParams;
  const context = await loadCityTaxonomyPageContext(readCitySearchParam(params));
  const page = Number(params.page ?? '1') || 1;
  const search = params.search?.trim();
  const isActive =
    params.isActive === 'true'
      ? true
      : params.isActive === 'false'
        ? false
        : undefined;
  const level =
    params.level === 'root' || params.level === 'child'
      ? params.level
      : undefined;

  const [result, parentOptions] = await Promise.all([
    listCityCategories({
      cityId: context.cityId,
      page,
      limit: 20,
      search: search || undefined,
      isActive,
      level,
    }),
    listActiveCityCategoriesForSelect(context.cityId),
  ]);

  return (
    <FranchiseeTaxonomyShell
      cities={context.cities}
      activeCityId={context.cityId}
      invalidCityFallback={context.invalidCityFallback}
    >
      <Suspense fallback={null}>
        <CityTaxonomyCategoriesView
          cityId={context.cityId}
          cityLabel={context.cityLabel}
          categories={result.data}
          parentOptions={parentOptions}
          page={result.meta.page}
          limit={result.meta.limit}
          total={result.meta.total}
          totalPages={result.meta.totalPages}
          search={search}
          isActive={params.isActive}
          level={params.level}
        />
      </Suspense>
    </FranchiseeTaxonomyShell>
  );
}
