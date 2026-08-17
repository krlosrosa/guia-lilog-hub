import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import { Money } from '~/modules/billing/domain/money.vo';

export type CatalogItemType = 'MODULE' | 'SERVICE';

export interface ICatalogItemEntityProps extends BaseEntityProps {
  type: CatalogItemType;
  name: string;
  description?: string | null;
  priceCents: number;
  isActive?: boolean;
}

export interface ICatalogItemDto {
  id: string;
  type: CatalogItemType;
  name: string;
  description: string | null;
  price: number;
  isActive: boolean;
  isContractable: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Global catalog entry for recurring modules or one-off services (RF02/RF03).
 * Deactivated items remain readable for existing contracts but cannot be newly
 * contracted (RF05).
 */
export class CatalogItem extends BaseEntity<ICatalogItemEntityProps> {
  private _type: CatalogItemType;
  private _name: string;
  private _description: string | null;
  private _price: Money;
  private _isActive: boolean;

  constructor(props: ICatalogItemEntityProps) {
    super(props);
    this._type = props.type;
    this._name = props.name.trim();
    this._description = props.description?.trim() ?? null;
    this._price = Money.fromCents(props.priceCents);
    this._isActive = props.isActive ?? true;

    if (this._name.length < 2) {
      throw new Error('Catalog item name must have at least 2 characters');
    }
  }

  get type(): CatalogItemType {
    return this._type;
  }

  get name(): string {
    return this._name;
  }

  get description(): string | null {
    return this._description;
  }

  get price(): Money {
    return this._price;
  }

  get isActive(): boolean {
    return this._isActive;
  }

  /** Whether new establishments can contract this item (RF05). */
  isContractable(): boolean {
    return this._isActive;
  }

  static createNew(input: {
    type: CatalogItemType;
    name: string;
    description?: string | null;
    price: number;
  }): CatalogItem {
    return new CatalogItem({
      type: input.type,
      name: input.name,
      description: input.description,
      priceCents: Money.fromDecimalBrl(input.price).toCents(),
      isActive: true,
    });
  }

  updateDetails(input: {
    name?: string;
    description?: string | null;
    price?: number;
    isActive?: boolean;
  }): void {
    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (trimmed.length < 2) {
        throw new Error('Catalog item name must have at least 2 characters');
      }
      this._name = trimmed;
    }

    if (input.description !== undefined) {
      this._description = input.description?.trim() ?? null;
    }

    if (input.price !== undefined) {
      this._price = Money.fromDecimalBrl(input.price);
    }

    if (input.isActive !== undefined) {
      this._isActive = input.isActive;
    }

    this._updatedAt = new Date();
  }

  deactivate(): void {
    this._isActive = false;
    this._updatedAt = new Date();
  }

  activate(): void {
    this._isActive = true;
    this._updatedAt = new Date();
  }

  toDto(): ICatalogItemDto {
    return {
      id: this.id,
      type: this._type,
      name: this._name,
      description: this._description,
      price: this._price.toDecimalBrl(),
      isActive: this._isActive,
      isContractable: this.isContractable(),
      createdAt: this._createdAt.toISOString(),
      updatedAt: this._updatedAt.toISOString(),
    };
  }
}
