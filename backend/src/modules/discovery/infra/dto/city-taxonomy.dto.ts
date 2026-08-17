import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

import { PaginationQueryDto } from '~/common/pagination/pagination-query.dto';

export class CityTaxonomyCityQueryDto {
  @IsUUID()
  cityId!: string;
}

export class ListCityTaxonomyCategoriesQueryDto extends PaginationQueryDto {
  @IsUUID()
  cityId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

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

  @IsOptional()
  @IsIn(['root', 'child'])
  level?: 'root' | 'child';
}

export class GetCityTaxonomyOverviewQueryDto {
  @IsUUID()
  cityId!: string;
}

export class CreateCityTaxonomyCategoryBodyDto {
  @IsUUID()
  cityId!: string;

  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  slug!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  legacyEnum?: string | null;

  @IsOptional()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCityTaxonomyCategoryBodyDto extends CreateCityTaxonomyCategoryBodyDto {}

export class ToggleCityTaxonomyCategoryStatusBodyDto {
  @IsUUID()
  cityId!: string;

  @IsBoolean()
  isActive!: boolean;
}

export class DeleteCityTaxonomyCategoryQueryDto {
  @IsUUID()
  cityId!: string;
}

export class SetCityTaxonomyCategoryActivationBodyDto {
  @IsUUID()
  cityId!: string;

  @IsBoolean()
  isActive!: boolean;
}

export class ListCityTaxonomyAttributesQueryDto extends PaginationQueryDto {
  @IsUUID()
  cityId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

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

export class CreateCityTaxonomyAttributeBodyDto {
  @IsUUID()
  cityId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  slug!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCityTaxonomyAttributeBodyDto extends CreateCityTaxonomyAttributeBodyDto {}

export class ToggleCityTaxonomyAttributeStatusBodyDto {
  @IsUUID()
  cityId!: string;

  @IsBoolean()
  isActive!: boolean;
}

export class DeleteCityTaxonomyAttributeQueryDto {
  @IsUUID()
  cityId!: string;
}

export class SetCityTaxonomyAttributeActivationBodyDto {
  @IsUUID()
  cityId!: string;

  @IsBoolean()
  isActive!: boolean;
}

export class SetCityTaxonomyAttributeCategoriesBodyDto {
  @IsUUID()
  cityId!: string;

  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  categoryIds!: string[];
}

export class ListCityTaxonomySynonymsQueryDto extends PaginationQueryDto {
  @IsUUID()
  cityId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @IsOptional()
  @IsIn(['CATEGORY', 'ATTRIBUTE'])
  kind?: 'CATEGORY' | 'ATTRIBUTE';
}

export class CreateCityTaxonomySynonymBodyDto {
  @IsUUID()
  cityId!: string;

  @IsIn(['CATEGORY', 'ATTRIBUTE'])
  kind!: 'CATEGORY' | 'ATTRIBUTE';

  @IsUUID()
  targetId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  term!: string;
}

export class DeleteCityTaxonomySynonymQueryDto {
  @IsUUID()
  cityId!: string;
}
