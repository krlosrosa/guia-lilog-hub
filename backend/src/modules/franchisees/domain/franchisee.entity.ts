import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import { AsaasWalletId } from '~/modules/franchisees/domain/asaas-wallet-id.vo';
import { BrazilianPhone } from '~/modules/franchisees/domain/brazilian-phone.vo';
import { CommissionRate } from '~/modules/franchisees/domain/commission-rate.vo';
import { FranchiseeName } from '~/modules/franchisees/domain/franchisee-name.vo';

export interface IFranchiseeEntityProps extends BaseEntityProps {
  userId: string;
  name: string;
  phone: string;
  commissionRate: number;
  isActive?: boolean;
  asaasWalletId?: string | null;
}

export interface IFranchiseeDto {
  id: string;
  userId: string;
  name: string;
  phone: string;
  commissionRate: number;
  asaasWalletId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export class Franchisee extends BaseEntity<IFranchiseeEntityProps> {
  private readonly _userId: string;
  private _name: FranchiseeName;
  private _phone: BrazilianPhone;
  private _commissionRate: CommissionRate;
  private _isActive: boolean;
  private _asaasWalletId: AsaasWalletId | null;

  constructor(props: IFranchiseeEntityProps) {
    super(props);
    this._userId = props.userId;
    this._name = FranchiseeName.create(props.name);
    this._phone = BrazilianPhone.create(props.phone);
    this._commissionRate = CommissionRate.create(props.commissionRate);
    this._isActive = props.isActive ?? true;
    this._asaasWalletId = props.asaasWalletId
      ? AsaasWalletId.create(props.asaasWalletId)
      : null;
  }

  get userId(): string {
    return this._userId;
  }

  get name(): FranchiseeName {
    return this._name;
  }

  get phone(): BrazilianPhone {
    return this._phone;
  }

  get commissionRate(): CommissionRate {
    return this._commissionRate;
  }

  get isActive(): boolean {
    return this._isActive;
  }

  get asaasWalletId(): AsaasWalletId | null {
    return this._asaasWalletId;
  }

  static createNew(input: {
    userId: string;
    name: string;
    phone: string;
    commissionRate: number;
  }): Franchisee {
    return new Franchisee({
      userId: input.userId,
      name: input.name,
      phone: input.phone,
      commissionRate: input.commissionRate,
      isActive: true,
    });
  }

  updateDetails(input: {
    name: string;
    phone: string;
    commissionRate: number;
  }): {
    name: string;
    phone: string;
    commissionRate: number;
    updatedAt: Date;
  } {
    this._name = FranchiseeName.create(input.name);
    this._phone = BrazilianPhone.create(input.phone);
    this._commissionRate = CommissionRate.create(input.commissionRate);
    this._updatedAt = new Date();

    return {
      name: this._name.toString(),
      phone: this._phone.toString(),
      commissionRate: this._commissionRate.toNumber(),
      updatedAt: this._updatedAt,
    };
  }

  setActive(isActive: boolean): { isActive: boolean; updatedAt: Date } {
    this._isActive = isActive;
    this._updatedAt = new Date();

    return { isActive: this._isActive, updatedAt: this._updatedAt };
  }

  linkWallet(walletId: string): { asaasWalletId: string; updatedAt: Date } {
    this._asaasWalletId = AsaasWalletId.create(walletId);
    this._updatedAt = new Date();

    return {
      asaasWalletId: this._asaasWalletId.toString(),
      updatedAt: this._updatedAt,
    };
  }

  unlinkWallet(): { asaasWalletId: null; updatedAt: Date } {
    this._asaasWalletId = null;
    this._updatedAt = new Date();

    return { asaasWalletId: null, updatedAt: this._updatedAt };
  }

  toDto(): IFranchiseeDto {
    return {
      id: this.id,
      userId: this._userId,
      name: this._name.toString(),
      phone: this._phone.toString(),
      commissionRate: this._commissionRate.toNumber(),
      asaasWalletId: this._asaasWalletId?.toString() ?? null,
      isActive: this._isActive,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }
}
