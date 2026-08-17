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

export class AdminListCityTaxonomyCategoriesQueryDto extends PaginationQueryDto {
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

export class AdminListCityTaxonomyAttributesQueryDto extends PaginationQueryDto {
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

export class AdminListCityTaxonomySynonymsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @IsOptional()
  @IsIn(['CATEGORY', 'ATTRIBUTE'])
  kind?: 'CATEGORY' | 'ATTRIBUTE';
}

export class AdminCreateCityTaxonomyCategoryBodyDto {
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

export class AdminUpdateCityTaxonomyCategoryBodyDto extends AdminCreateCityTaxonomyCategoryBodyDto {}

export class AdminToggleCityTaxonomyCategoryStatusBodyDto {
  @IsBoolean()
  isActive!: boolean;
}

export class AdminSetCityTaxonomyCategoryActivationBodyDto {
  @IsBoolean()
  isActive!: boolean;
}

export class AdminCreateCityTaxonomyAttributeBodyDto {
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

export class AdminUpdateCityTaxonomyAttributeBodyDto extends AdminCreateCityTaxonomyAttributeBodyDto {}

export class AdminToggleCityTaxonomyAttributeStatusBodyDto {
  @IsBoolean()
  isActive!: boolean;
}

export class AdminSetCityTaxonomyAttributeActivationBodyDto {
  @IsBoolean()
  isActive!: boolean;
}

export class AdminSetCityTaxonomyAttributeCategoriesBodyDto {
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  categoryIds!: string[];
}

export class AdminCreateCityTaxonomySynonymBodyDto {
  @IsIn(['CATEGORY', 'ATTRIBUTE'])
  kind!: 'CATEGORY' | 'ATTRIBUTE';

  @IsUUID()
  targetId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  term!: string;
}
