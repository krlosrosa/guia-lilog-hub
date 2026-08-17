import { getTaxonomyOverviewMetrics } from '~/actions/taxonomy/semantic-curation.actions';
import { AdminPageHeader } from '~/components/layouts/admin-page-header';
import { TaxonomyOverviewCards } from '~/features/taxonomy/components/taxonomy-overview-cards';
import { TaxonomyShell } from '~/features/taxonomy/components/taxonomy-shell';

export default async function TaxonomiaPage() {
  const metrics = await getTaxonomyOverviewMetrics();

  return (
    <TaxonomyShell>
      <div className="admin-page-enter space-y-8">
        <AdminPageHeader
          title="Taxonomia"
          description="Categorias, atributos, sinônimos e curadoria do enriquecimento por IA."
        />

        <TaxonomyOverviewCards metrics={metrics} />
      </div>
    </TaxonomyShell>
  );
}
