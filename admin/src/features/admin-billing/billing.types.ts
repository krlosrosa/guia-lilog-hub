export type CityPricingStatus = 'PRICED' | 'AWAITING_PRICING';

export type CityPriceDetailDto = {
  cityId: string;
  cityName: string;
  stateCode: string;
  slug: string;
  monthlyPrice: number | null;
  pricingStatus: CityPricingStatus;
  updatedAt: string | null;
};

export type CityPricingListItemDto = CityPriceDetailDto & {
  cityIsActive: boolean;
};

export type CatalogItemType = 'MODULE' | 'SERVICE';

export type CatalogItemDto = {
  id: string;
  type: CatalogItemType;
  name: string;
  description: string | null;
  price: number;
  isActive: boolean;
  isContractable: boolean;
  createdAt: string;
  updatedAt: string;
};

export type FranchiseeWalletPendencyDto = {
  franchiseeId: string;
  name: string;
  email: string;
  phone: string;
  commissionRate: number;
  cityCount: number;
};

export type WalletLinkStatus = 'CONNECTED' | 'PENDING' | 'NONE';

export type CityFranchiseInfo = {
  franchiseeId: string;
  franchiseeName: string;
  commissionRate: number;
  walletStatus: WalletLinkStatus;
};

export type PaginatedCityPrices = {
  data: CityPricingListItemDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type PaginatedCatalogItems = {
  data: CatalogItemDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type ListCityPricesParams = {
  page?: number;
  limit?: number;
  search?: string;
  stateCode?: string;
};

export type ListCatalogItemsParams = {
  page?: number;
  limit?: number;
  type?: CatalogItemType;
  isActive?: boolean;
};

export const CITY_NOT_FOUND_REASON = 'CITY_NOT_FOUND' as const;
export const CATALOG_ITEM_NOT_FOUND_REASON = 'CATALOG_ITEM_NOT_FOUND' as const;

export type PricingCityRow = CityPricingListItemDto & {
  franchise: CityFranchiseInfo | null;
};
