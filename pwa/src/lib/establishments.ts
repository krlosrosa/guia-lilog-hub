import 'server-only';

import {
  ApiNotFoundError,
  BackendFetchError,
  apiClient,
} from '~/lib/api-client';

export interface PublicCityDto {
  id: string;
  name: string;
  stateCode: string;
  slug: string;
  hostname: string | null;
}

export interface PublicEstablishmentDto {
  id: string;
  name: string;
  slug: string;
  category: string | null;
  addressSummary: string | null;
  coverUrl: string | null;
}

export interface PublicEstablishmentPhotoDto {
  id: string;
  url: string;
  sortOrder: number;
}

export interface PublicEstablishmentDetailDto extends PublicEstablishmentDto {
  description: string | null;
  categoryName: string | null;
  subcategoryName: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  cep: string | null;
  addressCity: string | null;
  addressState: string | null;
  lat: number | null;
  lng: number | null;
  logoUrl: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  instagramOrSite: string | null;
  businessHours: Record<
    string,
    { closed: true } | { intervals: { open: string; close: string }[] }
  > | null;
  photos: PublicEstablishmentPhotoDto[];
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export type FindCityByHostnameResult =
  | { found: true; city: PublicCityDto }
  | { found: false };

export async function findCityByHostname(
  host: string,
): Promise<FindCityByHostnameResult> {
  try {
    const response = await apiClient.get<{ city: PublicCityDto }>(
      `/v1/cities/by-hostname/${encodeURIComponent(host)}`,
    );

    return { found: true, city: response.city };
  } catch (error) {
    if (error instanceof ApiNotFoundError) {
      return { found: false };
    }

    throw error;
  }
}

export async function listPublicEstablishments(input: {
  citySlug: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedResult<PublicEstablishmentDto>> {
  const params = new URLSearchParams();

  if (input.page !== undefined) {
    params.set('page', String(input.page));
  }

  if (input.limit !== undefined) {
    params.set('limit', String(input.limit));
  }

  const query = params.toString();
  const path = `/v1/cities/${encodeURIComponent(input.citySlug)}/establishments${
    query ? `?${query}` : ''
  }`;

  try {
    return await apiClient.get<PaginatedResult<PublicEstablishmentDto>>(path);
  } catch (error) {
    if (error instanceof ApiNotFoundError) {
      return {
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      };
    }

    throw error;
  }
}

export type GetPublicEstablishmentResult =
  | { found: true; establishment: PublicEstablishmentDetailDto }
  | { found: false };

export async function getPublicEstablishment(input: {
  citySlug: string;
  establishmentId: string;
}): Promise<GetPublicEstablishmentResult> {
  try {
    const response = await apiClient.get<{ establishment: PublicEstablishmentDetailDto }>(
      `/v1/cities/${encodeURIComponent(input.citySlug)}/establishments/${encodeURIComponent(input.establishmentId)}`,
    );

    return { found: true, establishment: response.establishment };
  } catch (error) {
    if (error instanceof ApiNotFoundError) {
      return { found: false };
    }

    throw error;
  }
}

export { BackendFetchError };
