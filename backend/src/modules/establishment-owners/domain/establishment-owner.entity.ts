import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import {
  PROFILE_PHONE_REQUIRED_REASON,
  type EstablishmentOwnerFailureReason,
} from '~/modules/establishment-owners/domain/establishment-owner-reason-codes';
import { BrazilianPhone } from '~/modules/franchisees/domain/brazilian-phone.vo';

export interface IEstablishmentOwnerEntityProps extends BaseEntityProps {
  userId: string;
  name: string;
  phone?: string | null;
  isActive?: boolean;
}

export class EstablishmentOwner extends BaseEntity<IEstablishmentOwnerEntityProps> {
  private readonly _userId: string;
  private _name: string;
  private _phone: string | null;
  private _isActive: boolean;

  constructor(props: IEstablishmentOwnerEntityProps) {
    super(props);
    this._userId = props.userId;
    this._name = props.name;
    this._phone = props.phone ?? null;
    this._isActive = props.isActive ?? true;
  }

  get userId(): string {
    return this._userId;
  }

  get name(): string {
    return this._name;
  }

  get phone(): string | null {
    return this._phone;
  }

  get profileComplete(): boolean {
    return this._phone !== null;
  }

  get isActive(): boolean {
    return this._isActive;
  }

  static createNew(input: { userId: string; name: string }): EstablishmentOwner {
    return new EstablishmentOwner({
      userId: input.userId,
      name: input.name,
      isActive: true,
    });
  }

  updatePhone(rawPhone: string): { phone: string; updatedAt: Date } {
    const phone = BrazilianPhone.create(rawPhone);
    this._phone = phone.toString();
    this._updatedAt = new Date();

    return { phone: this._phone, updatedAt: this._updatedAt };
  }

  getProfileIncompleteReason(): typeof PROFILE_PHONE_REQUIRED_REASON | null {
    if (this.profileComplete) {
      return null;
    }

    return PROFILE_PHONE_REQUIRED_REASON;
  }

  assertProfileComplete(): EstablishmentOwnerFailureReason | null {
    return this.getProfileIncompleteReason();
  }
}

