export const ESTABLISHMENT_CATEGORIES = [
  'RESTAURANT',
  'BEAUTY',
  'HEALTH',
  'FASHION',
  'SERVICES',
  'OTHER',
] as const;

export type EstablishmentCategoryValue =
  (typeof ESTABLISHMENT_CATEGORIES)[number];

export type EstablishmentResumeGroupHint = 'profile' | 'hours-contact' | null;

export type EstablishmentClassificationSource = 'OWNER' | 'CURATION';

export type TaxonomyScope = 'GLOBAL' | 'LOCAL';

export type CategoryOption = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  scope: TaxonomyScope;
};

export type AttributeOption = {
  id: string;
  name: string;
  slug: string;
  scope: TaxonomyScope;
  categoryIds: string[];
};

export type EstablishmentTaxonomyOptions = {
  categories: CategoryOption[];
  attributes: AttributeOption[];
};

export type EstablishmentListItemDto = {
  id: string;
  name: string;
  category: EstablishmentCategoryValue | null;
  categoryName: string | null;
  subcategoryName: string | null;
  addressSummary: string | null;
  isComplete: boolean;
  isActive: boolean;
  resumeGroupHint: EstablishmentResumeGroupHint;
};

export type PaginatedEstablishments = {
  data: EstablishmentListItemDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type EstablishmentDto = {
  id: string;
  name: string;
  slug: string;
  isComplete: boolean;
  isActive: boolean;
};

export type EstablishmentPhotoDto = {
  id: string;
  storageKey: string;
  sortOrder: number;
};

export type BusinessHoursInterval = {
  open: string;
  close: string;
};

export type BusinessHoursDay =
  | { closed: true }
  | { intervals: BusinessHoursInterval[] };

export type BusinessHours = Partial<
  Record<
    | 'monday'
    | 'tuesday'
    | 'wednesday'
    | 'thursday'
    | 'friday'
    | 'saturday'
    | 'sunday',
    BusinessHoursDay
  >
>;

export type EstablishmentDetailDto = EstablishmentDto & {
  description: string | null;
  category: EstablishmentCategoryValue | null;
  categoryId: string | null;
  subcategoryId: string | null;
  categoryName: string | null;
  subcategoryName: string | null;
  categorySource: EstablishmentClassificationSource | null;
  cep: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  lat: number | null;
  lng: number | null;
  addressCity: string | null;
  addressState: string | null;
  coverPhotoKey: string | null;
  logoKey: string | null;
  businessHours: BusinessHours | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  instagramOrSite: string | null;
  photos: EstablishmentPhotoDto[];
};

export const ESTABLISHMENT_SLUG_DUPLICATE_REASON =
  'ESTABLISHMENT_SLUG_DUPLICATE' as const;

export type ListEstablishmentsParams = {
  page?: number;
  limit?: number;
};

export const PROFILE_PHONE_REQUIRED_REASON = 'PROFILE_PHONE_REQUIRED' as const;

export const ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON =
  'ESTABLISHMENT_CATEGORY_NOT_IN_CITY' as const;
export const ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON =
  'ESTABLISHMENT_SUBCATEGORY_REQUIRED' as const;
export const ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON =
  'ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED' as const;
export const ESTABLISHMENT_CATEGORY_INVALID_REASON =
  'ESTABLISHMENT_CATEGORY_INVALID' as const;

export type EstablishmentTaxonomyReasonCode =
  | typeof ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON
  | typeof ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON
  | typeof ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON
  | typeof ESTABLISHMENT_CATEGORY_INVALID_REASON;

const ESTABLISHMENT_CATEGORY_LABELS: Record<
  EstablishmentCategoryValue,
  string
> = {
  RESTAURANT: 'Restaurante e padaria',
  BEAUTY: 'Beleza e estética',
  HEALTH: 'Saúde',
  FASHION: 'Moda',
  SERVICES: 'Serviços',
  OTHER: 'Outros',
};

export function formatEstablishmentCategoryLabel(
  category: EstablishmentCategoryValue | null,
): string | null {
  if (!category) {
    return null;
  }
  return ESTABLISHMENT_CATEGORY_LABELS[category];
}

export function formatEstablishmentTaxonomyLabel(input: {
  categoryName: string | null;
  subcategoryName?: string | null;
  category?: EstablishmentCategoryValue | null;
}): string | null {
  if (input.categoryName) {
    if (input.subcategoryName) {
      return `${input.categoryName} · ${input.subcategoryName}`;
    }
    return input.categoryName;
  }

  return formatEstablishmentCategoryLabel(input.category ?? null);
}

export function countIncompleteEstablishments(
  establishments: EstablishmentListItemDto[],
): number {
  return establishments.filter((item) => !item.isComplete).length;
}
