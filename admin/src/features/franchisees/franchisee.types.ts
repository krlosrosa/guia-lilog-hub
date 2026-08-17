export type FranchiseeListItemDto = {
  id: string;
  name: string;
  email: string;
  phone: string;
  commissionRate: number;
  cityCount: number;
  isActive: boolean;
};

export type FranchiseeDto = {
  id: string;
  userId: string;
  name: string;
  phone: string;
  commissionRate: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type FranchiseeCityDto = {
  cityId: string;
  name: string;
  stateCode: string;
  slug: string;
  isActive: boolean;
};

export type FranchiseeDetailDto = FranchiseeDto & {
  email: string;
  cities: FranchiseeCityDto[];
};

export type FranchiseeMeDto = {
  name: string;
  email: string;
  commissionRate: number;
  cities: FranchiseeCityDto[];
};

export type PaginatedFranchisees = {
  data: FranchiseeListItemDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type ListFranchiseesParams = {
  page?: number;
  limit?: number;
  search?: string;
  cityId?: string;
  isActive?: boolean;
};

export const FRANCHISEE_REACTIVATION_CONFLICT_REASON =
  'FRANCHISEE_REACTIVATION_CONFLICT' as const;
export const FRANCHISEE_NOT_FOUND_REASON = 'FRANCHISEE_NOT_FOUND' as const;
export const FRANCHISEE_EMAIL_DUPLICATE_REASON =
  'FRANCHISEE_EMAIL_DUPLICATE' as const;
export const FRANCHISEE_CITY_OCCUPIED_REASON =
  'FRANCHISEE_CITY_OCCUPIED' as const;
export const FRANCHISEE_CITY_INACTIVE_REASON =
  'FRANCHISEE_CITY_INACTIVE' as const;
export const FRANCHISEE_LAST_CITY_REASON = 'FRANCHISEE_LAST_CITY' as const;

export type CreateFranchiseeResult = {
  franchisee: FranchiseeDto;
  temporaryPassword: string;
  email: string;
  cityLabel: string;
};

export function formatCommissionRate(rate: number): string {
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(rate);
  return `${formatted}%`;
}

export function formatBrazilianPhone(digits: string): string {
  const normalized = digits.replace(/\D/g, '');
  if (normalized.length === 11) {
    return `(${normalized.slice(0, 2)}) ${normalized.slice(2, 7)}-${normalized.slice(7)}`;
  }
  if (normalized.length === 10) {
    return `(${normalized.slice(0, 2)}) ${normalized.slice(2, 6)}-${normalized.slice(6)}`;
  }
  return digits;
}
