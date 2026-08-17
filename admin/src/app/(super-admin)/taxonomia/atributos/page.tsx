import { Suspense } from 'react';

import { listAttributes } from '~/actions/taxonomy/attributes.actions';
import { listActiveCategoriesForSelect } from '~/actions/taxonomy/categories.actions';
import { TaxonomyAttributesView } from '~/features/taxonomy/components/taxonomy-attributes-view';
import { TaxonomyShell } from '~/features/taxonomy/components/taxonomy-shell';

type AtributosPageProps = {
  searchParams: Promise<{
    page?: string;
    search?: string;
    isActive?: string;
  }>;
};

export default async function AtributosPage({ searchParams }: AtributosPageProps) {
  const params = await searchParams;
  const page = Number(params.page ?? '1') || 1;
  const search = params.search?.trim();
  const isActive =
    params.isActive === 'true'
      ? true
      : params.isActive === 'false'
        ? false
        : undefined;

  const [attributesResult, categories] = await Promise.all([
    listAttributes({
      page,
      limit: 20,
      search: search || undefined,
      isActive,
    }),
    listActiveCategoriesForSelect(),
  ]);

  return (
    <TaxonomyShell>
      <Suspense fallback={null}>
        <TaxonomyAttributesView
          attributes={attributesResult.data}
          categories={categories}
          page={attributesResult.meta.page}
          limit={attributesResult.meta.limit}
          total={attributesResult.meta.total}
          totalPages={attributesResult.meta.totalPages}
          search={search}
          isActive={params.isActive}
        />
      </Suspense>
    </TaxonomyShell>
  );
}
