import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

import { PaginationQueryDto } from '~/common/pagination/pagination-query.dto';

export class ListFranchiseesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @IsOptional()
  @IsUUID()
  cityId?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true') {
      return true;
    }
    if (value === 'false') {
      return false;
    }
    return value;
  })
  @IsBoolean()
  isActive?: boolean;
}

export class CreateFranchiseeBodyDto {
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  name!: string;

  @IsEmail()
  @MaxLength(255)
  email!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  commissionRate!: number;

  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  cityIds!: string[];
}

export class UpdateFranchiseeBodyDto {
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  name!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  commissionRate!: number;
}

export class ToggleFranchiseeStatusBodyDto {
  @IsBoolean()
  isActive!: boolean;
}

export class LinkFranchiseeCityBodyDto {
  @IsUUID()
  cityId!: string;
}

export class SwapFranchiseeCityBodyDto {
  @IsUUID()
  newCityId!: string;
}

export class UpdateFranchiseeWalletBodyDto {
  @ValidateIf((body: UpdateFranchiseeWalletBodyDto) => body.walletId !== null)
  @IsUUID('4')
  walletId!: string | null;
}
