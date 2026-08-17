import type { BrandPalette } from '~/modules/marketing/domain/marketing.types';

export type MarketingBrandProfileRecord = {
  id: string;
  franchiseeId: string;
  palette: BrandPalette;
  brandName: string | null;
};

export abstract class MarketingBrandProfileRepository {
  abstract findByFranchiseeId(
    franchiseeId: string,
  ): Promise<MarketingBrandProfileRecord | null>;

  abstract upsert(input: {
    franchiseeId: string;
    palette: BrandPalette;
    brandName: string | null;
  }): Promise<MarketingBrandProfileRecord>;
}
