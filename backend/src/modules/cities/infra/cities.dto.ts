import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

import { PaginationQueryDto } from '~/common/pagination/pagination-query.dto';

export class ListCitiesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(2)
  stateCode?: string;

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

export class CreateCityBodyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(2)
  stateCode!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(64)
  slug!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  hostname?: string;
}

export class UpdateCityBodyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(2)
  stateCode!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(64)
  slug!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  hostname?: string;
}

export class ToggleCityStatusBodyDto {
  @IsBoolean()
  isActive!: boolean;
}
