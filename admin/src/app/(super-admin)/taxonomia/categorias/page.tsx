import { Suspense } from 'react';

import {
  listActiveCategoriesForSelect,
  listCategories,
} from '~/actions/taxonomy/categories.actions';
import { TaxonomyCategoriesView } from '~/features/taxonomy/components/taxonomy-categories-view';
import { TaxonomyShell } from '~/features/taxonomy/components/taxonomy-shell';

type CategoriasPageProps = {
  searchParams: Promise<{
    page?: string;
    search?: string;
    isActive?: string;
    level?: string;
  }>;
};

export default async function CategoriasPage({ searchParams }: CategoriasPageProps) {
  const params = await searchParams;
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
    listCategories({
      page,
      limit: 20,
      search: search || undefined,
      isActive,
      level,
    }),
    listActiveCategoriesForSelect(),
  ]);

  return (
    <TaxonomyShell>
      <Suspense fallback={null}>
        <TaxonomyCategoriesView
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
    </TaxonomyShell>
  );
}
