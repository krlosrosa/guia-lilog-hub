import { Suspense } from 'react';

import { listActiveAttributesForSelect } from '~/actions/taxonomy/attributes.actions';
import { listActiveCategoriesForSelect } from '~/actions/taxonomy/categories.actions';
import { listSynonyms } from '~/actions/taxonomy/synonyms.actions';
import { TaxonomyShell } from '~/features/taxonomy/components/taxonomy-shell';
import { TaxonomySynonymsView } from '~/features/taxonomy/components/taxonomy-synonyms-view';
import type { SynonymKind } from '~/features/taxonomy/taxonomy.types';

type SinonimosPageProps = {
  searchParams: Promise<{
    page?: string;
    search?: string;
    kind?: string;
  }>;
};

export default async function SinonimosPage({ searchParams }: SinonimosPageProps) {
  const params = await searchParams;
  const page = Number(params.page ?? '1') || 1;
  const search = params.search?.trim();
  const kind =
    params.kind === 'CATEGORY' || params.kind === 'ATTRIBUTE'
      ? (params.kind as SynonymKind)
      : undefined;

  const [synonymsResult, categories, attributes] = await Promise.all([
    listSynonyms({
      page,
      limit: 20,
      search: search || undefined,
      kind,
    }),
    listActiveCategoriesForSelect(),
    listActiveAttributesForSelect(),
  ]);

  return (
    <TaxonomyShell>
      <Suspense fallback={null}>
        <TaxonomySynonymsView
          synonyms={synonymsResult.data}
          categories={categories}
          attributes={attributes}
          page={synonymsResult.meta.page}
          limit={synonymsResult.meta.limit}
          total={synonymsResult.meta.total}
          totalPages={synonymsResult.meta.totalPages}
          search={search}
          kind={params.kind}
        />
      </Suspense>
    </TaxonomyShell>
  );
}
