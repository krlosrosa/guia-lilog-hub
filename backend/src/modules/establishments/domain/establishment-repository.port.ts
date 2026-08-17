import type { BusinessHours } from '~/modules/establishments/domain/business-hours.vo';
import type { EstablishmentCategoryValue } from '~/modules/establishments/domain/establishment-category.vo';
import type { EstablishmentClassificationSource } from '~/modules/establishments/domain/establishment-reason-codes';
import type { BillingStatusSource } from '~/modules/establishments/domain/establishment.entity';
import type { Establishment } from '~/modules/establishments/domain/establishment.entity';

export interface ListEstablishmentsQuery {
  ownerId: string;
  cityId: string;
  page: number;
  limit: number;
}

export interface EstablishmentListItem {
  id: string;
  name: string;
  category: EstablishmentCategoryValue | null;
  addressSummary: string | null;
  isComplete: boolean;
  isActive: boolean;
  resumeGroupHint: 'profile' | 'hours-contact' | null;
}

export interface PublicEstablishmentListItem {
  id: string;
  name: string;
  slug: string;
  category: EstablishmentCategoryValue | null;
  addressSummary: string | null;
  coverPhotoKey: string | null;
}

export interface ListEstablishmentsResult {
  items: EstablishmentListItem[];
  total: number;
}

export interface ListPublicEstablishmentsQuery {
  cityId: string;
  page: number;
  limit: number;
  applyBillingVitrineGate?: boolean;
}

export interface ListPublicEstablishmentsResult {
  items: PublicEstablishmentListItem[];
  total: number;
}

export interface ApplyBillingEligibilityRow {
  establishmentId: string;
  status: string;
  eligible: boolean;
  eligibleUntil: Date | null;
  source: BillingStatusSource;
}

export abstract class EstablishmentRepository {
  abstract findById(id: string): Promise<Establishment | null>;

  abstract findByIdForOwner(
    id: string,
    ownerId: string,
    cityId: string,
  ): Promise<Establishment | null>;

  abstract save(establishment: Establishment): Promise<void>;

  abstract existsSlugInCity(
    slug: string,
    cityId: string,
    excludeEstablishmentId?: string,
  ): Promise<boolean>;

  abstract listSlugsByCity(cityId: string): Promise<string[]>;

  abstract list(query: ListEstablishmentsQuery): Promise<ListEstablishmentsResult>;

  abstract listPublicByCity(
    query: ListPublicEstablishmentsQuery,
  ): Promise<ListPublicEstablishmentsResult>;

  abstract findByIds(ids: string[]): Promise<Map<string, Establishment>>;

  abstract applyBillingEligibility(
    rows: ApplyBillingEligibilityRow[],
  ): Promise<number>;

  abstract updateClassification(
    establishmentId: string,
    leafCategoryId: string | null,
    categorySource: EstablishmentClassificationSource | null,
  ): Promise<void>;

  abstract updateCategoryId(
    establishmentId: string,
    categoryId: string | null,
  ): Promise<void>;
}

/** @deprecated Use EstablishmentRepository abstract class — kept for task/techspec naming. */
export type IEstablishmentRepository = EstablishmentRepository;

export type { BusinessHours };
