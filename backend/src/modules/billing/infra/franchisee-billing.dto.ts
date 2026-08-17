import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsUUID,
} from 'class-validator';

import { PaginationQueryDto } from '~/common/pagination/pagination-query.dto';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';

export class ListFranchiseeCommissionsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @IsOptional()
  @IsUUID()
  establishmentId?: string;

  @IsOptional()
  @IsEnum(['CREDIT_CARD', 'PIX'])
  billingType?: BillingType;
}

export class GetFranchiseeCommissionsSummaryQueryDto {
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @IsOptional()
  @IsUUID()
  establishmentId?: string;

  @IsOptional()
  @IsEnum(['CREDIT_CARD', 'PIX'])
  billingType?: BillingType;
}

export class ListFranchiseeClientsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  establishmentId?: string;
}
