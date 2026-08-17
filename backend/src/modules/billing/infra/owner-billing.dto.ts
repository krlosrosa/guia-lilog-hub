import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

import { PaginationQueryDto } from '~/common/pagination/pagination-query.dto';
import type {
  CheckoutIntent,
  CheckoutSessionStatus,
} from '~/modules/billing/domain/checkout-session.types';
import type {
  InvoiceSortField,
  InvoiceSortOrder,
  InvoiceStatusFilter,
} from '~/modules/billing/domain/invoice.types';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';

const INVOICE_STATUS_VALUES = [
  'PENDING',
  'CONFIRMED',
  'RECEIVED',
  'OVERDUE',
  'REFUNDED',
  'CANCELED',
  'PAID',
  'OPEN',
] as const satisfies readonly InvoiceStatusFilter[];

export class ListEstablishmentInvoicesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(INVOICE_STATUS_VALUES)
  status?: InvoiceStatusFilter;

  @IsOptional()
  @IsDateString()
  dueDateFrom?: string;

  @IsOptional()
  @IsDateString()
  dueDateTo?: string;

  @IsOptional()
  @IsEnum(['dueDate', 'amount', 'status'])
  sortBy?: InvoiceSortField;

  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortOrder?: InvoiceSortOrder;
}

/**
 * `PAYMENT_METHOD_CHANGE` is deliberately absent: that intent is addressed by
 * the subscription route, which carries the subscription in the path. Asking
 * for it here answers 400 instead of reaching the use case.
 */
const ESTABLISHMENT_CHECKOUT_INTENTS = [
  'BASE_SUBSCRIPTION',
  'MODULE',
  'SERVICE',
] as const satisfies readonly CheckoutIntent[];

export type EstablishmentCheckoutIntent =
  (typeof ESTABLISHMENT_CHECKOUT_INTENTS)[number];

/**
 * No payer data and no payment method: both are collected on the Asaas-hosted
 * page (decisão de 2026-08-14), so the body carries only the commercial
 * intent.
 */
export class CreateEstablishmentCheckoutSessionBodyDto {
  @IsEnum(ESTABLISHMENT_CHECKOUT_INTENTS)
  intent!: EstablishmentCheckoutIntent;

  @ValidateIf(
    (body: CreateEstablishmentCheckoutSessionBodyDto) =>
      body.intent === 'MODULE' || body.intent === 'SERVICE',
  )
  @IsUUID()
  catalogItemId?: string;
}

export interface CreateCheckoutSessionResponseDto {
  sessionId: string;
  checkoutUrl: string;
  expiresAt: string;
}

export interface CheckoutSessionStatusResponseDto {
  sessionId: string;
  intent: CheckoutIntent;
  status: CheckoutSessionStatus;
  checkoutUrl: string | null;
  expiresAt: string;
  billingType: BillingType | null;
  subscriptionId: string | null;
}

export class CancelSubscriptionBodyDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  reason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
