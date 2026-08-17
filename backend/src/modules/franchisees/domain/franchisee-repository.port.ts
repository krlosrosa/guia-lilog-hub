import type { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

export interface ListFranchiseesQuery {
  page: number;
  limit: number;
  search?: string;
  cityId?: string;
  isActive?: boolean;
}

export interface FranchiseeListItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  commissionRate: number;
  cityCount: number;
  isActive: boolean;
}

export interface FranchiseeCityDto {
  cityId: string;
  name: string;
  stateCode: string;
  slug: string;
  isActive: boolean;
}

export interface ListFranchiseesResult {
  items: FranchiseeListItem[];
  total: number;
}

export interface ActiveFranchiseeByCityDto {
  franchiseeId: string;
  franchiseeName: string;
  commissionRate: number;
  walletId: string | null;
}

export interface FranchiseeWalletPendencyDto {
  franchiseeId: string;
  name: string;
  email: string;
  phone: string;
  commissionRate: number;
  cityCount: number;
}

export abstract class FranchiseeRepository {
  abstract findById(id: string): Promise<Franchisee | null>;

  abstract findByUserId(userId: string): Promise<Franchisee | null>;

  abstract list(query: ListFranchiseesQuery): Promise<ListFranchiseesResult>;

  abstract save(franchisee: Franchisee): Promise<void>;

  abstract existsEmail(
    email: string,
    excludeUserId?: string,
  ): Promise<boolean>;

  /**
   * Returns true when another active franchisee is linked to the city.
   * Inactive franchisees do not occupy a city (RF14).
   */
  abstract hasActiveFranchiseeOnCity(
    cityId: string,
    excludeFranchiseeId?: string,
  ): Promise<boolean>;

  abstract countCities(franchiseeId: string): Promise<number>;

  abstract linkCity(franchiseeId: string, cityId: string): Promise<void>;

  abstract unlinkCity(franchiseeId: string, cityId: string): Promise<void>;

  /** Atomically removes fromCityId and links toCityId for the franchisee. */
  abstract swapCity(
    franchiseeId: string,
    fromCityId: string,
    toCityId: string,
  ): Promise<void>;

  abstract listCitiesByFranchiseeId(
    franchiseeId: string,
  ): Promise<FranchiseeCityDto[]>;

  abstract findActiveByCity(
    cityId: string,
  ): Promise<ActiveFranchiseeByCityDto | null>;

  abstract listActiveWithoutWallet(): Promise<FranchiseeWalletPendencyDto[]>;

  abstract existsWalletId(
    walletId: string,
    excludeFranchiseeId?: string,
  ): Promise<boolean>;
}

/** @deprecated Use FranchiseeRepository abstract class — kept for task/techspec naming. */
export type IFranchiseeRepository = FranchiseeRepository;
