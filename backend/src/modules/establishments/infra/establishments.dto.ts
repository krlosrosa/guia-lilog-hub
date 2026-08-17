import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { PaginationQueryDto } from '~/common/pagination/pagination-query.dto';
import type { MediaUploadKind } from '~/modules/media/domain/media.constants';

export class ListEstablishmentsQueryDto extends PaginationQueryDto {}

export class ListPublicEstablishmentsQueryDto extends PaginationQueryDto {}

export class CreateEstablishmentBodyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;
}

export class PatchEstablishmentIdentityBodyDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string | null;
}

export class PatchEstablishmentAddressBodyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(9)
  cep!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  street!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(20)
  number!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  complement?: string | null;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  neighborhood!: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string | null;

  @IsOptional()
  @IsString()
  @Length(2, 2)
  state?: string | null;

  @IsOptional()
  @IsBoolean()
  locationCleared?: boolean;
}

export class PatchEstablishmentProfileBodyDto {
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsUUID()
  subcategoryId?: string | null;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  attributeIds?: string[];

  @IsOptional()
  @ValidateNested()
  @Type(() => PatchEstablishmentAddressBodyDto)
  address?: PatchEstablishmentAddressBodyDto;
}

export class PatchEstablishmentHoursBodyDto {
  @IsOptional()
  @IsObject()
  businessHours!: Record<string, unknown> | null;
}

export class PatchEstablishmentContactBodyDto {
  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  whatsapp?: string | null;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  instagramOrSite?: string | null;
}

export class ToggleEstablishmentStatusBodyDto {
  @IsBoolean()
  isActive!: boolean;
}

export class PresignEstablishmentMediaBodyDto {
  @IsIn(['cover', 'logo', 'gallery'])
  kind!: MediaUploadKind;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  contentType!: string;
}

export class ConfirmEstablishmentMediaBodyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(512)
  storageKey!: string;
}

export class SuggestEstablishmentFieldBodyDto {
  @IsIn(['description', 'taxonomy', 'hours'])
  field!: 'description' | 'taxonomy' | 'hours';

  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  prompt!: string;
}

export class AddEstablishmentGalleryPhotoBodyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(512)
  storageKey!: string;
}
