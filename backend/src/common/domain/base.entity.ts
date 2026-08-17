import { randomUUID } from 'node:crypto';

export interface BaseEntityProps {
  id?: string;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date | null;
}

export abstract class BaseEntity<Props extends BaseEntityProps> {
  protected readonly _id: string;
  protected readonly _createdAt: Date;
  protected _updatedAt: Date;
  protected _deletedAt: Date | null;

  constructor(protected readonly props: Props) {
    this._id = props.id ?? randomUUID();
    this._createdAt = props.createdAt ?? new Date();
    this._updatedAt = props.updatedAt ?? new Date();
    this._deletedAt = props.deletedAt ?? null;
  }

  get id(): string {
    return this._id;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  get deletedAt(): Date | null {
    return this._deletedAt;
  }

  get isDeleted(): boolean {
    return this._deletedAt !== null;
  }

  softDelete(): { deletedAt: Date; updatedAt: Date } {
    const now = new Date();
    this._deletedAt = now;
    this._updatedAt = now;
    return { deletedAt: now, updatedAt: now };
  }

  restore(): { deletedAt: null; updatedAt: Date } {
    const now = new Date();
    this._deletedAt = null;
    this._updatedAt = now;
    return { deletedAt: null, updatedAt: now };
  }
}
