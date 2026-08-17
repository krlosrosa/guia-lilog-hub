import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { PaginationQueryDto } from '~/common/pagination/pagination-query.dto';

export class ListReviewsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['ANSWERED', 'UNANSWERED'])
  replyStatus?: 'ANSWERED' | 'UNANSWERED';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @IsOptional()
  @IsIn(['desc', 'asc'])
  sortOrder: 'desc' | 'asc' = 'desc';
}

export class ReviewReplyBodyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  replyText!: string;
}

export class ReportReviewBodyDto {
  @IsIn(['OFFENSIVE', 'FAKE_OR_SPAM', 'NOT_A_CUSTOMER', 'OTHER'])
  reason!: 'OFFENSIVE' | 'FAKE_OR_SPAM' | 'NOT_A_CUSTOMER' | 'OTHER';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class ReviewIdParamDto {
  @IsUUID()
  reviewId!: string;
}

export class EstablishmentIdParamDto {
  @IsUUID()
  establishmentId!: string;
}

export interface ReviewDto {
  id: string;
  rating: number;
  comment: string | null;
  authorDisplayName: string;
  createdAt: string;
  replyText: string | null;
  repliedAt: string | null;
  replyUpdatedAt: string | null;
  hasPendingReport: boolean;
}

export interface ReviewSummaryDto {
  average: number | null;
  total: number;
  unanswered: number;
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>;
}

export interface ReviewReportDto {
  id: string;
  reviewId: string;
  reason: string;
  description: string | null;
  status: string;
  createdAt: string;
}
