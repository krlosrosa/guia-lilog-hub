import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { IsOptionalHttpUrl } from '~/modules/cinema-agenda/infra/cinema-agenda.validators';

export class ListCinemasQueryDto {
  @IsUUID()
  cityId!: string;

  @IsDateString()
  weekStart!: string;
}

export class RegisterStandaloneCinemaBodyDto {
  @IsUUID()
  cityId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  addressLine?: string | null;

  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(2048)
  programmingUrl!: string;
}

export class RegisterLinkedCinemaBodyDto {
  @IsUUID()
  cityId!: string;

  @IsUUID()
  establishmentId!: string;

  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(2048)
  programmingUrl!: string;
}

export class GetWeeklyAgendaQueryDto {
  @IsUUID()
  cityId!: string;

  @IsDateString()
  weekStart!: string;
}

export class StartCollectionBodyDto {
  @IsUUID()
  cityId!: string;

  @IsDateString()
  weekStart!: string;

  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(2048)
  sourceUrl?: string;

  @IsOptional()
  @IsBoolean()
  forceAi?: boolean;
}

export class ExtractionTemplateQueryDto {
  @IsUUID()
  cityId!: string;
}

export class GetCollectionRunQueryDto {
  @IsUUID()
  cityId!: string;
}

export class SaveAgendaSessionDto {
  @IsDateString()
  sessionDate!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(10)
  startTime!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  room?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  format?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceFullCents?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceHalfCents?: number | null;
}

export class SaveAgendaFilmDto {
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  synopsis?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  durationMinutes?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  ageRating?: string | null;

  @IsOptional()
  @IsOptionalHttpUrl()
  @MaxLength(2048)
  ticketUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  posterKey?: string | null;

  @IsOptional()
  @IsOptionalHttpUrl()
  @MaxLength(2048)
  posterSourceUrl?: string | null;

  @ValidateNested({ each: true })
  @Type(() => SaveAgendaSessionDto)
  @ArrayMaxSize(500)
  sessions!: SaveAgendaSessionDto[];
}

export class SaveWeeklyAgendaBodyDto {
  @IsUUID()
  cityId!: string;

  @IsDateString()
  weekStart!: string;

  @ValidateNested({ each: true })
  @Type(() => SaveAgendaFilmDto)
  @ArrayMaxSize(100)
  films!: SaveAgendaFilmDto[];

  @IsOptional()
  @IsUUID()
  collectionRunId?: string;

  @IsOptional()
  @IsBoolean()
  replaceConfirmed?: boolean;
}

export class SetAgendaStatusBodyDto {
  @IsUUID()
  cityId!: string;

  @IsUUID()
  cinemaId!: string;

  @IsIn(['DRAFT', 'FINALIZED'])
  status!: 'DRAFT' | 'FINALIZED';
}

export class ProposedTemplateActionBodyDto {
  @IsUUID()
  cityId!: string;

  @IsUUID()
  templateId!: string;
}
