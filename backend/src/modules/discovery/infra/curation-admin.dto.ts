import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

import { PaginationQueryDto } from '~/common/pagination/pagination-query.dto';

export class ListCurationEstablishmentsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @IsOptional()
  @IsUUID()
  cityId?: string;

  @IsOptional()
  @IsIn(['low-confidence', 'unclassified', 'stale', 'curated'])
  priority?: 'low-confidence' | 'unclassified' | 'stale' | 'curated';
}

export class SaveCurationCorrectionBodyDto {
  @IsOptional()
  @IsUUID()
  categoryId?: string | null;

  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(255, { each: true })
  services!: string[];

  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(255, { each: true })
  specialties!: string[];

  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  attributeIds!: string[];
}
