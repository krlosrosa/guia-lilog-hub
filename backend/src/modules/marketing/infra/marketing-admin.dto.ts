import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class UpsertAgentBodyDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  key!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  displayName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  description!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  icon!: string;

  @IsInt()
  @Min(0)
  sortOrder!: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ToggleAgentStatusBodyDto {
  @IsBoolean()
  isActive!: boolean;
}

export class ReorderAgentsBodyDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReorderAgentItemDto)
  items!: ReorderAgentItemDto[];
}

export class ReorderAgentItemDto {
  @IsUUID()
  id!: string;

  @IsInt()
  @Min(0)
  sortOrder!: number;
}

export class InterviewPolicyBodyDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  requiredSlots!: string[];

  @IsInt()
  @Min(1)
  @Max(10)
  maxQuestions!: number;

  @IsString()
  @IsNotEmpty()
  conductionInstructions!: string;
}

export class PublishAgentVersionBodyDto {
  @IsUUID()
  agentId!: string;

  @IsString()
  @IsNotEmpty()
  instructions!: string;

  @ValidateNested()
  @Type(() => InterviewPolicyBodyDto)
  interviewPolicy!: InterviewPolicyBodyDto;

  @IsObject()
  outputSchema!: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  activate?: boolean;
}

export class UpsertGlobalInstructionsBodyDto {
  @IsString()
  @IsNotEmpty()
  content!: string;
}
