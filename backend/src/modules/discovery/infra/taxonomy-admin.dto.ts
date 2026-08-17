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

export class ListTaxonomyCategoriesQueryDto extends PaginationQueryDto {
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

export class CreateTaxonomyCategoryBodyDto {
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

export class UpdateTaxonomyCategoryBodyDto extends CreateTaxonomyCategoryBodyDto {}

export class ToggleTaxonomyCategoryStatusBodyDto {
  @IsBoolean()
  isActive!: boolean;
}

export class ListTaxonomyAttributesQueryDto extends PaginationQueryDto {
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

export class CreateTaxonomyAttributeBodyDto {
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

export class UpdateTaxonomyAttributeBodyDto extends CreateTaxonomyAttributeBodyDto {}

export class ToggleTaxonomyAttributeStatusBodyDto {
  @IsBoolean()
  isActive!: boolean;
}

export class SetAttributeCategoriesBodyDto {
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  categoryIds!: string[];
}

export class ListTaxonomySynonymsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @IsOptional()
  @IsIn(['CATEGORY', 'ATTRIBUTE'])
  kind?: 'CATEGORY' | 'ATTRIBUTE';
}

export class CreateTaxonomySynonymBodyDto {
  @IsIn(['CATEGORY', 'ATTRIBUTE'])
  kind!: 'CATEGORY' | 'ATTRIBUTE';

  @IsUUID()
  targetId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  term!: string;
}
