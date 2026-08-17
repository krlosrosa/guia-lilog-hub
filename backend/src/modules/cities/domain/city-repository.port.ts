import type { City } from '~/modules/cities/domain/city.entity';

export interface ListCitiesQuery {
  page: number;
  limit: number;
  search?: string;
  stateCode?: string;
  isActive?: boolean;
}

export interface ListCitiesResult {
  items: City[];
  total: number;
}

export abstract class CityRepository {
  abstract save(city: City): Promise<City>;

  abstract findById(id: string): Promise<City | null>;

  /**
   * Case-insensitive name match with normalized UF (uppercase).
   * Implementations must align with DB unique index on (lower(name), upper(state_code)).
   */
  abstract existsByNameAndState(
    name: string,
    stateCode: string,
    excludeCityId?: string,
  ): Promise<boolean>;

  abstract existsBySlug(
    slug: string,
    excludeCityId?: string,
  ): Promise<boolean>;

  abstract existsByHostname(
    hostname: string,
    excludeCityId?: string,
  ): Promise<boolean>;

  abstract list(query: ListCitiesQuery): Promise<ListCitiesResult>;

  /** Case-insensitive hostname match; returns only active, non-deleted cities. */
  abstract findByHostname(hostname: string): Promise<City | null>;

  /** Case-insensitive slug match; returns only active, non-deleted cities. */
  abstract findActiveBySlug(slug: string): Promise<City | null>;

  /** Case-insensitive slug match; returns any non-deleted city. */
  abstract findBySlug(slug: string): Promise<City | null>;

  /** All active, non-deleted cities for public listing (no pagination). */
  abstract listActivePublic(): Promise<City[]>;
}

/** @deprecated Use CityRepository abstract class — kept for task/techspec naming. */
export type ICityRepository = CityRepository;
