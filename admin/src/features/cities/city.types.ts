export type CityDto = {
  id: string;
  name: string;
  stateCode: string;
  slug: string;
  hostname: string | null;
  country: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PaginatedCities = {
  data: CityDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type ListCitiesParams = {
  page?: number;
  limit?: number;
  search?: string;
  stateCode?: string;
  isActive?: boolean;
};

export const CITY_DUPLICATE_REASON = 'CITY_DUPLICATE' as const;
export const CITY_SLUG_DUPLICATE_REASON = 'CITY_SLUG_DUPLICATE' as const;
export const CITY_HOSTNAME_DUPLICATE_REASON = 'CITY_HOSTNAME_DUPLICATE' as const;
