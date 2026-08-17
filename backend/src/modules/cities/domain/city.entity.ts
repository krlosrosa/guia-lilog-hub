import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import { BrazilianStateCode } from '~/modules/cities/domain/brazilian-state-code.vo';
import { CityHostname } from '~/modules/cities/domain/city-hostname.vo';
import { CityName } from '~/modules/cities/domain/city-name.vo';
import { CitySlug } from '~/modules/cities/domain/city-slug.vo';

export const CITY_DEFAULT_COUNTRY = 'Brasil' as const;

export interface ICityEntityProps extends BaseEntityProps {
  name: string;
  stateCode: string;
  slug: string;
  hostname?: string | null;
  country?: string;
  isActive?: boolean;
}

export interface ICityDto {
  id: string;
  name: string;
  stateCode: string;
  slug: string;
  hostname: string | null;
  country: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IPublicCityDto {
  id: string;
  name: string;
  stateCode: string;
  slug: string;
  hostname: string | null;
}

export class City extends BaseEntity<ICityEntityProps> {
  private _name: CityName;
  private _stateCode: BrazilianStateCode;
  private _slug: CitySlug;
  private _hostname: CityHostname | null;
  private readonly _country: typeof CITY_DEFAULT_COUNTRY;
  private _isActive: boolean;

  constructor(props: ICityEntityProps) {
    super(props);
    this._name = CityName.create(props.name);
    this._stateCode = BrazilianStateCode.create(props.stateCode);
    this._slug = CitySlug.create(props.slug);
    this._hostname = CityHostname.create(props.hostname);
    this._country = CITY_DEFAULT_COUNTRY;
    this._isActive = props.isActive ?? true;

    if (props.country !== undefined && props.country !== CITY_DEFAULT_COUNTRY) {
      throw new Error('City country must be Brasil');
    }
  }

  get name(): CityName {
    return this._name;
  }

  get stateCode(): BrazilianStateCode {
    return this._stateCode;
  }

  get slug(): CitySlug {
    return this._slug;
  }

  get hostname(): CityHostname | null {
    return this._hostname;
  }

  get country(): typeof CITY_DEFAULT_COUNTRY {
    return this._country;
  }

  get isActive(): boolean {
    return this._isActive;
  }

  static createNew(input: {
    name: string;
    stateCode: string;
    slug: string;
    hostname?: string | null;
  }): City {
    return new City({
      name: input.name,
      stateCode: input.stateCode,
      slug: input.slug,
      hostname: input.hostname,
      isActive: true,
    });
  }

  updateDetails(input: {
    name: string;
    stateCode: string;
    slug: string;
    hostname?: string | null;
  }): {
    name: string;
    stateCode: string;
    slug: string;
    hostname: string | null;
    updatedAt: Date;
  } {
    this._name = CityName.create(input.name);
    this._stateCode = BrazilianStateCode.create(input.stateCode);
    this._slug = CitySlug.create(input.slug);
    this._hostname = CityHostname.create(input.hostname);
    this._updatedAt = new Date();

    return {
      name: this._name.toString(),
      stateCode: this._stateCode.toString(),
      slug: this._slug.toString(),
      hostname: this._hostname?.toString() ?? null,
      updatedAt: this._updatedAt,
    };
  }

  setActive(isActive: boolean): { isActive: boolean; updatedAt: Date } {
    this._isActive = isActive;
    this._updatedAt = new Date();

    return { isActive: this._isActive, updatedAt: this._updatedAt };
  }

  toDto(): ICityDto {
    return {
      id: this.id,
      name: this._name.toString(),
      stateCode: this._stateCode.toString(),
      slug: this._slug.toString(),
      hostname: this._hostname?.toString() ?? null,
      country: this._country,
      isActive: this._isActive,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }

  toPublicDto(): IPublicCityDto {
    return {
      id: this.id,
      name: this._name.toString(),
      stateCode: this._stateCode.toString(),
      slug: this._slug.toString(),
      hostname: this._hostname?.toString() ?? null,
    };
  }
}
