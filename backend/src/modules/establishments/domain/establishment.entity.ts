import { z } from 'zod';

import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import {
  BusinessHoursValue,
  type BusinessHours,
} from '~/modules/establishments/domain/business-hours.vo';
import { CompletenessService } from '~/modules/establishments/domain/completeness.service';
import { EstablishmentAddress } from '~/modules/establishments/domain/establishment-address.vo';
import {
  EstablishmentCategory,
  type EstablishmentCategoryValue,
} from '~/modules/establishments/domain/establishment-category.vo';
import type { EstablishmentClassificationSource } from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentSlug } from '~/modules/establishments/domain/establishment-slug.vo';
import { BrazilianPhone } from '~/modules/franchisees/domain/brazilian-phone.vo';

export type BillingStatusSource = 'WEBHOOK' | 'RECONCILIATION' | 'BACKFILL';

const EstablishmentNameSchema = z
  .string()
  .trim()
  .min(1, { message: 'Establishment name is required' })
  .max(255, { message: 'Establishment name must be at most 255 characters' });

const EstablishmentDescriptionSchema = z
  .string()
  .trim()
  .max(300, { message: 'Description must be at most 300 characters' })
  .nullable();

export interface IEstablishmentEntityProps extends BaseEntityProps {
  ownerId: string;
  cityId: string;
  name: string;
  slug: string;
  description?: string | null;
  category?: EstablishmentCategoryValue | null;
  leafCategoryId?: string | null;
  categoryId?: string | null;
  subcategoryId?: string | null;
  categoryName?: string | null;
  subcategoryName?: string | null;
  categorySource?: EstablishmentClassificationSource | null;
  cep?: string | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  lat?: number | null;
  lng?: number | null;
  addressCity?: string | null;
  addressState?: string | null;
  coverPhotoKey?: string | null;
  logoKey?: string | null;
  businessHours?: BusinessHours | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  instagramOrSite?: string | null;
  isComplete?: boolean;
  isActive?: boolean;
  billingStatus?: string | null;
  billingEligible?: boolean;
  billingEligibleUntil?: Date | null;
  billingStatusSource?: string | null;
  billingStatusUpdatedAt?: Date | null;
}

export interface IEstablishmentPhotoDto {
  id: string;
  storageKey: string;
  sortOrder: number;
}

export interface IEstablishmentDto {
  id: string;
  ownerId: string;
  cityId: string;
  name: string;
  slug: string;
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
  isComplete: boolean;
  isActive: boolean;
  photos: IEstablishmentPhotoDto[];
  createdAt: string;
  updatedAt: string;
}

export class Establishment extends BaseEntity<IEstablishmentEntityProps> {
  private readonly _ownerId: string;
  private readonly _cityId: string;
  private _name: string;
  private _slug: EstablishmentSlug;
  private _description: string | null;
  private _category: EstablishmentCategory | null;
  private _leafCategoryId: string | null;
  private _categoryId: string | null;
  private _subcategoryId: string | null;
  private _categoryName: string | null;
  private _subcategoryName: string | null;
  private _categorySource: EstablishmentClassificationSource | null;
  private _address: EstablishmentAddress | null;
  private _lat: number | null;
  private _lng: number | null;
  private _addressCity: string | null;
  private _addressState: string | null;
  private _locationCleared: boolean;
  private _coverPhotoKey: string | null;
  private _logoKey: string | null;
  private _businessHours: BusinessHoursValue | null;
  private _phone: BrazilianPhone | null;
  private _whatsapp: BrazilianPhone | null;
  private _email: string | null;
  private _instagramOrSite: string | null;
  private _isComplete: boolean;
  private _isActive: boolean;
  private _billingStatus: string | null;
  private _billingEligible: boolean;
  private _billingEligibleUntil: Date | null;
  private _billingStatusSource: string | null;
  private _billingStatusUpdatedAt: Date | null;

  constructor(props: IEstablishmentEntityProps) {
    super(props);
    this._ownerId = props.ownerId;
    this._cityId = props.cityId;
    this._name = EstablishmentNameSchema.parse(props.name);
    this._slug = EstablishmentSlug.create(props.slug);
    this._description =
      props.description === undefined
        ? null
        : EstablishmentDescriptionSchema.parse(props.description);
    this._category = props.category
      ? EstablishmentCategory.create(props.category)
      : null;
    this._leafCategoryId = props.leafCategoryId ?? null;
    this._categoryId =
      props.subcategoryId === null || props.subcategoryId === undefined
        ? props.categoryId ?? props.leafCategoryId ?? null
        : props.categoryId ?? null;
    this._subcategoryId = props.subcategoryId ?? null;
    this._categoryName = props.categoryName ?? null;
    this._subcategoryName = props.subcategoryName ?? null;
    this._categorySource = props.categorySource ?? null;
    this._lat = props.lat ?? null;
    this._lng = props.lng ?? null;
    this._addressCity = props.addressCity ?? null;
    this._addressState = props.addressState ?? null;
    this._locationCleared = false;
    this._address = Establishment.hasCompleteAddressFields(props)
      ? EstablishmentAddress.create({
          cep: props.cep!,
          street: props.street!,
          number: props.number!,
          complement: props.complement,
          neighborhood: props.neighborhood!,
          lat: this._lat,
          lng: this._lng,
          city: this._addressCity,
          state: this._addressState,
        })
      : null;
    this._coverPhotoKey = props.coverPhotoKey ?? null;
    this._logoKey = props.logoKey ?? null;
    this._businessHours =
      props.businessHours === undefined || props.businessHours === null
        ? null
        : BusinessHoursValue.create(props.businessHours);
    this._phone = props.phone ? BrazilianPhone.create(props.phone) : null;
    this._whatsapp = props.whatsapp
      ? BrazilianPhone.create(props.whatsapp)
      : null;
    this._email = props.email ?? null;
    this._instagramOrSite = props.instagramOrSite ?? null;
    this._isActive = props.isActive ?? true;
    this._isComplete =
      props.isComplete ?? CompletenessService.isComplete(this.toCompletenessInput());
    this._billingStatus = props.billingStatus ?? null;
    this._billingEligible = props.billingEligible ?? true;
    this._billingEligibleUntil = props.billingEligibleUntil ?? null;
    this._billingStatusSource = props.billingStatusSource ?? null;
    this._billingStatusUpdatedAt = props.billingStatusUpdatedAt ?? null;
  }

  get ownerId(): string {
    return this._ownerId;
  }

  get cityId(): string {
    return this._cityId;
  }

  get name(): string {
    return this._name;
  }

  get slug(): EstablishmentSlug {
    return this._slug;
  }

  get description(): string | null {
    return this._description;
  }

  get category(): EstablishmentCategory | null {
    return this._category;
  }

  get leafCategoryId(): string | null {
    return this._leafCategoryId;
  }

  get categoryId(): string | null {
    return this._categoryId;
  }

  get subcategoryId(): string | null {
    return this._subcategoryId;
  }

  get categoryName(): string | null {
    return this._categoryName;
  }

  get subcategoryName(): string | null {
    return this._subcategoryName;
  }

  get categorySource(): EstablishmentClassificationSource | null {
    return this._categorySource;
  }

  get address(): EstablishmentAddress | null {
    return this._address;
  }

  get lat(): number | null {
    return this._lat;
  }

  get lng(): number | null {
    return this._lng;
  }

  get addressCity(): string | null {
    return this._addressCity;
  }

  get addressState(): string | null {
    return this._addressState;
  }

  get locationCleared(): boolean {
    return this._locationCleared;
  }

  get coverPhotoKey(): string | null {
    return this._coverPhotoKey;
  }

  get logoKey(): string | null {
    return this._logoKey;
  }

  get businessHours(): BusinessHoursValue | null {
    return this._businessHours;
  }

  get phone(): BrazilianPhone | null {
    return this._phone;
  }

  get whatsapp(): BrazilianPhone | null {
    return this._whatsapp;
  }

  get email(): string | null {
    return this._email;
  }

  get instagramOrSite(): string | null {
    return this._instagramOrSite;
  }

  get isComplete(): boolean {
    return this._isComplete;
  }

  get isActive(): boolean {
    return this._isActive;
  }

  get billingStatus(): string | null {
    return this._billingStatus;
  }

  get billingEligible(): boolean {
    return this._billingEligible;
  }

  get billingEligibleUntil(): Date | null {
    return this._billingEligibleUntil;
  }

  get billingStatusSource(): string | null {
    return this._billingStatusSource;
  }

  get billingStatusUpdatedAt(): Date | null {
    return this._billingStatusUpdatedAt;
  }

  static createNew(input: {
    ownerId: string;
    cityId: string;
    name: string;
    slug: string;
  }): Establishment {
    return new Establishment({
      ownerId: input.ownerId,
      cityId: input.cityId,
      name: input.name,
      slug: input.slug,
      isComplete: false,
      isActive: true,
    });
  }

  updateIdentity(input: {
    name?: string;
    slug?: string;
    description?: string | null;
  }): {
    name: string;
    slug: string;
    description: string | null;
    isComplete: boolean;
    updatedAt: Date;
  } {
    if (input.name !== undefined) {
      this._name = EstablishmentNameSchema.parse(input.name);
    }

    if (input.slug !== undefined) {
      this._slug = EstablishmentSlug.create(input.slug);
    }

    if (input.description !== undefined) {
      this._description = EstablishmentDescriptionSchema.parse(input.description);
    }

    this._updatedAt = new Date();
    this.recalculateCompleteness();

    return {
      name: this._name,
      slug: this._slug.toString(),
      description: this._description,
      isComplete: this._isComplete,
      updatedAt: this._updatedAt,
    };
  }

  updateProfile(input: {
    address?: {
      cep: string;
      street: string;
      number: string;
      complement?: string | null;
      neighborhood: string;
      lat?: number | null;
      lng?: number | null;
      city?: string | null;
      state?: string | null;
      locationCleared?: boolean;
    };
  }): {
    address: ReturnType<EstablishmentAddress['toPlain']> | null;
    isComplete: boolean;
    updatedAt: Date;
  } {
    if (input.address !== undefined) {
      const { locationCleared, city, state, lat, lng, ...addressFields } =
        input.address;

      if (locationCleared === true) {
        this._locationCleared = true;
        this._lat = null;
        this._lng = null;
      } else {
        this._locationCleared = false;

        if (lat !== undefined) {
          this._lat = lat;
        }

        if (lng !== undefined) {
          this._lng = lng;
        }
      }

      if (city !== undefined) {
        this._addressCity = city;
      }

      if (state !== undefined) {
        this._addressState = state;
      }

      this._address = EstablishmentAddress.create({
        ...addressFields,
        lat: this._lat,
        lng: this._lng,
        city: this._addressCity,
        state: this._addressState,
      });
    }

    this._updatedAt = new Date();
    this.recalculateCompleteness();

    return {
      address: this._address?.toPlain() ?? null,
      isComplete: this._isComplete,
      updatedAt: this._updatedAt,
    };
  }

  applyClassification(input: {
    leafCategoryId: string;
    categoryId: string;
    subcategoryId: string | null;
    categoryName: string | null;
    subcategoryName: string | null;
    categorySource: EstablishmentClassificationSource;
  }): { isComplete: boolean; updatedAt: Date } {
    this._leafCategoryId = input.leafCategoryId;
    this._categoryId = input.categoryId;
    this._subcategoryId = input.subcategoryId;
    this._categoryName = input.categoryName;
    this._subcategoryName = input.subcategoryName;
    this._categorySource = input.categorySource;
    this._category = null;
    this._updatedAt = new Date();
    this.recalculateCompleteness();

    return {
      isComplete: this._isComplete,
      updatedAt: this._updatedAt,
    };
  }

  updateBusinessHours(
    businessHours: BusinessHours | null,
  ): {
    businessHours: BusinessHours | null;
    updatedAt: Date;
  } {
    this._businessHours =
      businessHours === null ? null : BusinessHoursValue.create(businessHours);
    this._updatedAt = new Date();

    return {
      businessHours: this._businessHours?.toPlain() ?? null,
      updatedAt: this._updatedAt,
    };
  }

  updateContact(input: {
    phone?: string;
    whatsapp?: string | null;
    email?: string | null;
    instagramOrSite?: string | null;
  }): {
    phone: string | null;
    whatsapp: string | null;
    email: string | null;
    instagramOrSite: string | null;
    isComplete: boolean;
    updatedAt: Date;
  } {
    if (input.phone !== undefined) {
      this._phone = BrazilianPhone.create(input.phone);
    }

    if (input.whatsapp !== undefined) {
      this._whatsapp =
        input.whatsapp === null
          ? null
          : BrazilianPhone.create(input.whatsapp);
    }

    if (input.email !== undefined) {
      this._email = input.email;
    }

    if (input.instagramOrSite !== undefined) {
      this._instagramOrSite = input.instagramOrSite;
    }

    this._updatedAt = new Date();
    this.recalculateCompleteness();

    return {
      phone: this._phone?.toString() ?? null,
      whatsapp: this._whatsapp?.toString() ?? null,
      email: this._email,
      instagramOrSite: this._instagramOrSite,
      isComplete: this._isComplete,
      updatedAt: this._updatedAt,
    };
  }

  setActive(isActive: boolean): { isActive: boolean; updatedAt: Date } {
    this._isActive = isActive;
    this._updatedAt = new Date();

    return { isActive: this._isActive, updatedAt: this._updatedAt };
  }

  applyBillingEligibility(input: {
    status: string;
    eligible: boolean;
    eligibleUntil: Date | null;
    source: BillingStatusSource;
  }): { updatedAt: Date } {
    this._billingStatus = input.status;
    this._billingEligible = input.eligible;
    this._billingEligibleUntil = input.eligibleUntil;
    this._billingStatusSource = input.source;
    this._billingStatusUpdatedAt = new Date();
    this._updatedAt = new Date();

    return { updatedAt: this._updatedAt };
  }

  setCoverPhotoKey(coverPhotoKey: string | null): {
    coverPhotoKey: string | null;
    updatedAt: Date;
  } {
    this._coverPhotoKey = coverPhotoKey;
    this._updatedAt = new Date();

    return {
      coverPhotoKey: this._coverPhotoKey,
      updatedAt: this._updatedAt,
    };
  }

  setLogoKey(logoKey: string | null): {
    logoKey: string | null;
    updatedAt: Date;
  } {
    this._logoKey = logoKey;
    this._updatedAt = new Date();

    return {
      logoKey: this._logoKey,
      updatedAt: this._updatedAt,
    };
  }

  addressSummary(): string | null {
    return this._address?.toSummary() ?? null;
  }

  toCompletenessInput() {
    return {
      name: this._name,
      categoryId: this._leafCategoryId,
      cep: this._address?.cep ?? null,
      street: this._address?.street ?? null,
      number: this._address?.number ?? null,
      neighborhood: this._address?.neighborhood ?? null,
      phone: this._phone?.toString() ?? null,
    };
  }

  toDto(): IEstablishmentDto {
    return {
      id: this.id,
      ownerId: this._ownerId,
      cityId: this._cityId,
      name: this._name,
      slug: this._slug.toString(),
      description: this._description,
      category: this._category?.toString() ?? null,
      categoryId: this._categoryId,
      subcategoryId: this._subcategoryId,
      categoryName: this._categoryName,
      subcategoryName: this._subcategoryName,
      categorySource: this._categorySource,
      cep: this._address?.cep ?? null,
      street: this._address?.street ?? null,
      number: this._address?.number ?? null,
      complement: this._address?.complement ?? null,
      neighborhood: this._address?.neighborhood ?? null,
      lat: this._lat,
      lng: this._lng,
      addressCity: this._addressCity,
      addressState: this._addressState,
      coverPhotoKey: this._coverPhotoKey,
      logoKey: this._logoKey,
      businessHours: this._businessHours?.toPlain() ?? null,
      phone: this._phone?.toString() ?? null,
      whatsapp: this._whatsapp?.toString() ?? null,
      email: this._email,
      instagramOrSite: this._instagramOrSite,
      isComplete: this._isComplete,
      isActive: this._isActive,
      photos: [],
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }

  private recalculateCompleteness(): void {
    this._isComplete = CompletenessService.isComplete(this.toCompletenessInput());
  }

  private static hasCompleteAddressFields(
    props: Pick<
      IEstablishmentEntityProps,
      'cep' | 'street' | 'number' | 'neighborhood'
    >,
  ): boolean {
    return (
      props.cep !== null &&
      props.cep !== undefined &&
      props.cep.trim().length > 0 &&
      props.street !== null &&
      props.street !== undefined &&
      props.street.trim().length > 0 &&
      props.number !== null &&
      props.number !== undefined &&
      props.number.trim().length > 0 &&
      props.neighborhood !== null &&
      props.neighborhood !== undefined &&
      props.neighborhood.trim().length > 0
    );
  }
}
