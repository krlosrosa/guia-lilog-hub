import type {
  AsaasFailureReason,
  BASE_SUBSCRIPTION_ALREADY_EXISTS_REASON,
  BASE_SUBSCRIPTION_REQUIRED_REASON,
  CATALOG_ITEM_INVALID_TYPE_REASON,
  CATALOG_ITEM_NOT_CONTRACTABLE_REASON,
  CATALOG_ITEM_NOT_FOUND_REASON,
  CHECKOUT_SESSION_ALREADY_OPEN_REASON,
  CITY_NOT_FOUND_REASON,
  CITY_PRICE_NOT_CONFIGURED_REASON,
  MODULE_ALREADY_CONTRACTED_REASON,
  SUBSCRIPTION_FORBIDDEN_REASON,
  SUBSCRIPTION_NEXT_DUE_DATE_UNAVAILABLE_REASON,
  SUBSCRIPTION_NOT_FOUND_REASON,
} from '~/modules/billing/domain/billing-reason-codes';
import type {
  EstablishmentScopedInput,
  EstablishmentTenantContext,
} from '~/modules/establishments/application/establishment-tenant.types';
import type {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';

/**
 * Discriminated by intent so the fields each one needs are required by the type
 * instead of being validated at runtime: a MODULE without `catalogItemId` or a
 * payment-method change without `subscriptionId` cannot be expressed.
 */
export type ICreateCheckoutSessionUseCaseRequestDto =
  | (EstablishmentScopedInput & { intent: 'BASE_SUBSCRIPTION' })
  | (EstablishmentScopedInput & { intent: 'MODULE'; catalogItemId: string })
  | (EstablishmentScopedInput & { intent: 'SERVICE'; catalogItemId: string })
  | (EstablishmentTenantContext & {
      intent: 'PAYMENT_METHOD_CHANGE';
      subscriptionId: string;
    });

export interface ICreateCheckoutSessionUseCaseResponseDto {
  sessionId: string;
  checkoutUrl: string;
  expiresAt: string;
}

export type CreateCheckoutSessionFailureReason =
  | typeof ESTABLISHMENT_NOT_FOUND_REASON
  | typeof ESTABLISHMENT_FORBIDDEN_REASON
  | typeof CITY_NOT_FOUND_REASON
  | typeof CITY_PRICE_NOT_CONFIGURED_REASON
  | typeof BASE_SUBSCRIPTION_ALREADY_EXISTS_REASON
  | typeof BASE_SUBSCRIPTION_REQUIRED_REASON
  | typeof CATALOG_ITEM_NOT_FOUND_REASON
  | typeof CATALOG_ITEM_NOT_CONTRACTABLE_REASON
  | typeof CATALOG_ITEM_INVALID_TYPE_REASON
  | typeof MODULE_ALREADY_CONTRACTED_REASON
  | typeof SUBSCRIPTION_NOT_FOUND_REASON
  | typeof SUBSCRIPTION_FORBIDDEN_REASON
  | typeof SUBSCRIPTION_NEXT_DUE_DATE_UNAVAILABLE_REASON
  | typeof CHECKOUT_SESSION_ALREADY_OPEN_REASON
  | AsaasFailureReason;

export type CreateCheckoutSessionOutput =
  | { success: true; result: ICreateCheckoutSessionUseCaseResponseDto }
  | { success: false; reason: CreateCheckoutSessionFailureReason };
