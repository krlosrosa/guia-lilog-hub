import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import { Email } from '~/modules/auth/domain/email.vo';

export const USER_ROLES = [
  'SUPER_ADMIN',
  'FRANCHISEE',
  'ESTABLISHMENT_OWNER',
] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const AUTH_PROVIDERS = ['LOCAL', 'GOOGLE'] as const;
export type AuthProvider = (typeof AUTH_PROVIDERS)[number];

export interface IUserEntityProps extends BaseEntityProps {
  email: string;
  passwordHash: string | null;
  authProvider?: AuthProvider;
  externalId?: string | null;
  role: UserRole;
  mustChangePassword?: boolean;
}

export interface IUserAuthDto {
  id: string;
  email: string;
  role: UserRole;
  mustChangePassword: boolean;
}

export class User extends BaseEntity<IUserEntityProps> {
  private _email: Email;
  private _passwordHash: string | null;
  private _authProvider: AuthProvider;
  private _externalId: string | null;
  private _role: UserRole;
  private _mustChangePassword: boolean;

  constructor(props: IUserEntityProps) {
    super(props);
    this._email = Email.create(props.email);
    this._passwordHash = props.passwordHash;
    this._authProvider = props.authProvider ?? 'LOCAL';
    this._externalId = props.externalId ?? null;
    this._role = props.role;
    this._mustChangePassword = props.mustChangePassword ?? true;
  }

  get email(): Email {
    return this._email;
  }

  get passwordHash(): string | null {
    return this._passwordHash;
  }

  get authProvider(): AuthProvider {
    return this._authProvider;
  }

  get externalId(): string | null {
    return this._externalId;
  }

  get role(): UserRole {
    return this._role;
  }

  get mustChangePassword(): boolean {
    return this._mustChangePassword;
  }

  static createNew(input: {
    email: string;
    passwordHash: string;
    role: UserRole;
    mustChangePassword?: boolean;
  }): User {
    return new User({
      email: input.email,
      passwordHash: input.passwordHash,
      authProvider: 'LOCAL',
      externalId: null,
      role: input.role,
      mustChangePassword: input.mustChangePassword ?? true,
    });
  }

  static createGoogleOwner(input: {
    email: string;
    externalId: string;
  }): User {
    return new User({
      email: input.email,
      passwordHash: null,
      authProvider: 'GOOGLE',
      externalId: input.externalId,
      role: 'ESTABLISHMENT_OWNER',
      mustChangePassword: false,
    });
  }

  syncGoogleExternalId(externalId: string): {
    externalId: string;
    updatedAt: Date;
  } {
    this._externalId = externalId;
    this._updatedAt = new Date();

    return {
      externalId: this._externalId,
      updatedAt: this._updatedAt,
    };
  }

  toAuthDto(): IUserAuthDto {
    return {
      id: this.id,
      email: this.email.toString(),
      role: this.role,
      mustChangePassword: this.mustChangePassword,
    };
  }

  changePassword(newHash: string): {
    passwordHash: string;
    mustChangePassword: boolean;
    updatedAt: Date;
  } {
    this._passwordHash = newHash;
    this._mustChangePassword = false;
    this._updatedAt = new Date();

    return {
      passwordHash: this._passwordHash,
      mustChangePassword: false,
      updatedAt: this._updatedAt,
    };
  }
}
