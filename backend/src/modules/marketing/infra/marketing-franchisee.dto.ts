import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

import { PaginationQueryDto } from '~/common/pagination/pagination-query.dto';

export class SaveBrandProfileBodyDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  colors!: string[];

  @IsOptional()
  @IsString()
  @MaxLength(255)
  brandName?: string | null;
}

export class StartOnboardingSessionBodyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  agentKey!: string;
}

export class OnboardingAnswerBodyDto {
  @IsString()
  @IsNotEmpty()
  slot!: string;

  @IsString()
  @IsNotEmpty()
  question!: string;

  @IsString()
  @IsNotEmpty()
  value!: string;
}

export class AnswerOnboardingQuestionBodyDto {
  @ValidateNested()
  @Type(() => OnboardingAnswerBodyDto)
  answer!: OnboardingAnswerBodyDto;
}

export class PatchOnboardingReviewBodyDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OnboardingAnswerBodyDto)
  answers?: OnboardingAnswerBodyDto[];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  directInstruction?: string | null;
}

export class RefineContentBodyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  instruction!: string;
}

export class ListCampaignsQueryDto extends PaginationQueryDto {}
