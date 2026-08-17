import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { MarketingBrandProfileRepository } from '~/modules/marketing/domain/marketing-brand-profile-repository.port';
import type { FranchiseeContext } from '~/modules/marketing/domain/marketing.types';

export async function buildFranchiseeContext(
  franchiseeRepository: FranchiseeRepository,
  brandProfileRepository: MarketingBrandProfileRepository,
  franchiseeId: string,
): Promise<FranchiseeContext> {
  const cities = await franchiseeRepository.listCitiesByFranchiseeId(
    franchiseeId,
  );
  const brandProfile =
    await brandProfileRepository.findByFranchiseeId(franchiseeId);

  return {
    cityNames: cities.map((city) => city.name),
    brandName: brandProfile?.brandName ?? null,
    palette: brandProfile?.palette ?? null,
  };
}
