import { prefetchPricingCatalogData } from '~/actions/billing-admin.actions';
import { AdminPricingCatalogView } from '~/components/features/admin-billing/AdminPricingCatalogView';

export default async function PrecificacaoCatalogoPage() {
  const { cityPrices, catalog, pendencies, cityFranchiseByCityId } =
    await prefetchPricingCatalogData();

  return (
    <AdminPricingCatalogView
      initialCityPrices={cityPrices}
      initialCatalog={catalog}
      initialPendencies={pendencies}
      cityFranchiseByCityId={cityFranchiseByCityId}
    />
  );
}
