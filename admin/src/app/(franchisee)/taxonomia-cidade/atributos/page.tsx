import { Suspense } from 'react';

import {
  listCityAttributes,
} from '~/actions/taxonomy-city/attributes.actions';
import { listActiveCityCategoriesForSelect } from '~/actions/taxonomy-city/categories.actions';
import { CityTaxonomyAttributesView } from '~/features/taxonomy-city/components/city-taxonomy-attributes-view';
import { FranchiseeTaxonomyShell } from '~/features/taxonomy-city/components/franchisee-taxonomy-shell';
import {
  loadCityTaxonomyPageContext,
  readCitySearchParam,
} from '~/features/taxonomy-city/load-city-taxonomy-context';

type AtributosPageProps = {
  searchParams: Promise<{
    cidade?: string;
    page?: string;
    search?: string;
    isActive?: string;
  }>;
};

export default async function AtributosCidadePage({
  searchParams,
}: AtributosPageProps) {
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

  const [result, categories] = await Promise.all([
    listCityAttributes({
      cityId: context.cityId,
      page,
      limit: 20,
      search: search || undefined,
      isActive,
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
        <CityTaxonomyAttributesView
          cityId={context.cityId}
          cityLabel={context.cityLabel}
          attributes={result.data}
          categories={categories}
          page={result.meta.page}
          limit={result.meta.limit}
          total={result.meta.total}
          totalPages={result.meta.totalPages}
          search={search}
          isActive={params.isActive}
        />
      </Suspense>
    </FranchiseeTaxonomyShell>
  );
}
