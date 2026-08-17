import {
  getCityCurationDetailOrNotFound,
  saveCityCurationCorrection,
} from '~/actions/taxonomy-city/curation.actions';
import { FranchiseeTaxonomyShell } from '~/features/taxonomy-city/components/franchisee-taxonomy-shell';
import {
  loadCityTaxonomyPageContext,
  readCitySearchParam,
} from '~/features/taxonomy-city/load-city-taxonomy-context';
import { buildCityQueryString } from '~/features/taxonomy-city/resolve-city-scope';
import { SemanticCurationDetail } from '~/features/taxonomy/components/semantic-curation-detail';

type CuradoriaDetailPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cidade?: string }>;
};

export default async function CuradoriaCidadeDetailPage({
  params,
  searchParams,
}: CuradoriaDetailPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const context = await loadCityTaxonomyPageContext(readCitySearchParam(query));
  const detail = await getCityCurationDetailOrNotFound(
    context.cityId,
    id,
    context.cityStateCode,
  );

  const listHref = `/taxonomia-cidade/curadoria?${buildCityQueryString(context.cityId)}`;

  return (
    <FranchiseeTaxonomyShell
      cities={context.cities}
      activeCityId={context.cityId}
      invalidCityFallback={context.invalidCityFallback}
    >
      <SemanticCurationDetail
        detail={detail}
        listHref={listHref}
        breadcrumbHref={listHref}
        cityLabel={context.cityLabel}
        onSaveCorrection={async (establishmentId, input) =>
          saveCityCurationCorrection(context.cityId, establishmentId, input)
        }
      />
    </FranchiseeTaxonomyShell>
  );
}
