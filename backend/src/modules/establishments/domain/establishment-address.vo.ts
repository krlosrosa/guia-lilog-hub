import { z } from 'zod';

function normalizeCep(raw: string): string {
  return raw.replace(/\D/g, '');
}

export interface EstablishmentAddressProps {
  cep: string;
  street: string;
  number: string;
  complement: string | null;
  neighborhood: string;
  lat?: number | null;
  lng?: number | null;
  city?: string | null;
  state?: string | null;
}

const EstablishmentAddressSchema = z.object({
  cep: z
    .string()
    .trim()
    .transform(normalizeCep)
    .refine((digits) => digits.length === 8, {
      message: 'CEP must have 8 digits after normalization',
    }),
  street: z
    .string()
    .trim()
    .min(1, { message: 'Street is required' })
    .max(255, { message: 'Street must be at most 255 characters' }),
  number: z
    .string()
    .trim()
    .min(1, { message: 'Number is required' })
    .max(20, { message: 'Number must be at most 20 characters' }),
  complement: z
    .string()
    .trim()
    .max(255, { message: 'Complement must be at most 255 characters' })
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  neighborhood: z
    .string()
    .trim()
    .min(1, { message: 'Neighborhood is required' })
    .max(255, { message: 'Neighborhood must be at most 255 characters' }),
  lat: z
    .number()
    .min(-90, { message: 'Latitude must be between -90 and 90' })
    .max(90, { message: 'Latitude must be between -90 and 90' })
    .nullable()
    .optional(),
  lng: z
    .number()
    .min(-180, { message: 'Longitude must be between -180 and 180' })
    .max(180, { message: 'Longitude must be between -180 and 180' })
    .nullable()
    .optional(),
  city: z
    .string()
    .trim()
    .max(100, { message: 'City must be at most 100 characters' })
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  state: z
    .string()
    .trim()
    .length(2, { message: 'State must be a 2-character UF code' })
    .nullable()
    .optional()
    .transform((value) => value ?? null),
});

export class EstablishmentAddress {
  private constructor(private readonly props: EstablishmentAddressProps) {}

  static create(input: {
    cep: string;
    street: string;
    number: string;
    complement?: string | null;
    neighborhood: string;
    lat?: number | null;
    lng?: number | null;
    city?: string | null;
    state?: string | null;
  }): EstablishmentAddress {
    const parsed = EstablishmentAddressSchema.parse(input);
    return new EstablishmentAddress(parsed);
  }

  get cep(): string {
    return this.props.cep;
  }

  get street(): string {
    return this.props.street;
  }

  get number(): string {
    return this.props.number;
  }

  get complement(): string | null {
    return this.props.complement;
  }

  get neighborhood(): string {
    return this.props.neighborhood;
  }

  get lat(): number | null {
    return this.props.lat ?? null;
  }

  get lng(): number | null {
    return this.props.lng ?? null;
  }

  get city(): string | null {
    return this.props.city ?? null;
  }

  get state(): string | null {
    return this.props.state ?? null;
  }

  toPlain(): EstablishmentAddressProps {
    return { ...this.props };
  }

  toSummary(): string {
    return `${this.props.street}, ${this.props.number} — ${this.props.neighborhood}`;
  }

  equals(other: EstablishmentAddress): boolean {
    return (
      this.props.cep === other.props.cep &&
      this.props.street === other.props.street &&
      this.props.number === other.props.number &&
      this.props.complement === other.props.complement &&
      this.props.neighborhood === other.props.neighborhood &&
      (this.props.lat ?? null) === (other.props.lat ?? null) &&
      (this.props.lng ?? null) === (other.props.lng ?? null) &&
      (this.props.city ?? null) === (other.props.city ?? null) &&
      (this.props.state ?? null) === (other.props.state ?? null)
    );
  }
}
