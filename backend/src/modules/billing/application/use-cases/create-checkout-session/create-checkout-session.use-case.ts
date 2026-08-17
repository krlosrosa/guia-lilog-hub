import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { BillingFacade } from '~/modules/billing/application/facades/billing.facade';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import type {
  AsaasBillingType,
  AsaasChargeType,
  AsaasCheckout,
  CheckoutCallbackInput,
  CreateCheckoutInput,
} from '~/modules/billing/application/gateways/providers/asaas.types';
import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { buildCheckoutCallbackUrls } from '~/modules/billing/application/helpers/build-checkout-callback-urls';
import { mapAsaasProviderError } from '~/modules/billing/application/helpers/map-asaas-provider-error';
import type {
  CreateCheckoutSessionFailureReason,
  CreateCheckoutSessionOutput,
  ICreateCheckoutSessionUseCaseRequestDto,
} from '~/modules/billing/application/use-cases/create-checkout-session/create-checkout-session.interface';
import {
  BASE_SUBSCRIPTION_ALREADY_EXISTS_REASON,
  BASE_SUBSCRIPTION_REQUIRED_REASON,
  CATALOG_ITEM_INVALID_TYPE_REASON,
  CATALOG_ITEM_NOT_CONTRACTABLE_REASON,
  CATALOG_ITEM_NOT_FOUND_REASON,
  CHECKOUT_SESSION_ALREADY_OPEN_REASON,
  CHECKOUT_SESSION_CREATION_FAILED_REASON,
  CITY_NOT_FOUND_REASON,
  CITY_PRICE_NOT_CONFIGURED_REASON,
  MODULE_ALREADY_CONTRACTED_REASON,
  SUBSCRIPTION_FORBIDDEN_REASON,
  SUBSCRIPTION_NEXT_DUE_DATE_UNAVAILABLE_REASON,
  SUBSCRIPTION_NOT_FOUND_REASON,
  type AsaasFailureReason,
} from '~/modules/billing/domain/billing-reason-codes';
import { CatalogItemRepository } from '~/modules/billing/domain/catalog-item-repository.port';
import type {
  CatalogItem,
  CatalogItemType,
} from '~/modules/billing/domain/catalog-item.entity';
import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import type { CheckoutSplitSnapshot } from '~/modules/billing/domain/checkout-session.types';
import { CityPriceRepository } from '~/modules/billing/domain/city-price-repository.port';
import { buildCheckoutSplitSnapshot } from '~/modules/billing/domain/services/billing-split.service';
import { canContractModule } from '~/modules/billing/domain/services/module-contract-eligibility.service';
import { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';
import { CitiesFacade } from '~/modules/cities/application/facades/cities.facade';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import { FranchiseesFacade } from '~/modules/franchisees/application/facades/franchisees.facade';

const MS_PER_MINUTE = 60_000;
const DEFAULT_EXPIRATION_MINUTES = 60;
const BASE_SUBSCRIPTION_ITEM_NAME = 'Mensalidade Guia Comercial';
const BASE_SUBSCRIPTION_ITEM_DESCRIPTION = 'Assinatura mensal do Guia Comercial';
const PAYMENT_METHOD_CHANGE_ITEM_DESCRIPTION =
  'Atualização da forma de pagamento';
const MODULE_ITEM_NAME_FALLBACK = 'Módulo Guia Comercial';

/**
 * Recurring charges accept credit card only — the Asaas API rejects PIX with
 * RECURRENT (spike da task 1.0). One-off services keep PIX available.
 */
const RECURRENT_BILLING_TYPES: readonly AsaasBillingType[] = ['CREDIT_CARD'];
const DETACHED_BILLING_TYPES: readonly AsaasBillingType[] = [
  'CREDIT_CARD',
  'PIX',
];

interface CheckoutPlan {
  ownerId: string;
  establishmentId: string;
  cityId: string;
  amountCents: number;
  itemName: string;
  itemDescription: string;
  chargeType: AsaasChargeType;
  billingTypes: readonly AsaasBillingType[];
  catalogItemId: string | null;
  replacesSubscriptionId: string | null;
  /** Date-only string; only recurring intents carry a subscription block. */
  nextDueDate: string | null;
}

type PlanResult =
  | { success: true; plan: CheckoutPlan }
  | { success: false; reason: CreateCheckoutSessionFailureReason };

type CatalogItemResult =
  | { success: true; catalogItem: CatalogItem }
  | { success: false; reason: CreateCheckoutSessionFailureReason };

/**
 * Single entry point for every payment intent. It absorbs the commercial rules
 * that used to live in `subscribe-establishment`, `contract-module` and
 * `purchase-service`, freezes the price server-side, records the split in force
 * and only then materialises the session on the Asaas hosted checkout.
 *
 * No payer data is sent: the session is created without `customer` and without
 * `customerData` (decisão de 2026-08-14), and the Asaas page collects name,
 * CPF/CNPJ, phone and address itself.
 */
@Injectable()
export class CreateCheckoutSessionUseCase extends AbstractUseCase<
  ICreateCheckoutSessionUseCaseRequestDto,
  CreateCheckoutSessionOutput
> {
  constructor(
    private readonly configService: ConfigService,
    private readonly establishmentsFacade: EstablishmentsFacade,
    private readonly citiesFacade: CitiesFacade,
    private readonly franchiseesFacade: FranchiseesFacade,
    private readonly billingFacade: BillingFacade,
    private readonly cityPriceRepository: CityPriceRepository,
    private readonly catalogItemRepository: CatalogItemRepository,
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly checkoutSessionRepository: CheckoutSessionRepository,
    private readonly asaasProvider: AsaasProvider,
  ) {
    super();
  }

  async execute(
    input: ICreateCheckoutSessionUseCaseRequestDto,
  ): Promise<CreateCheckoutSessionOutput> {
    const planned = await this.resolvePlan(input);

    if (!planned.success) {
      return planned;
    }

    const plan = planned.plan;
    const openSession = await this.checkoutSessionRepository.findOpenByIntent({
      establishmentId: plan.establishmentId,
      intent: input.intent,
      catalogItemId: plan.catalogItemId,
    });

    if (openSession) {
      return { success: false, reason: CHECKOUT_SESSION_ALREADY_OPEN_REASON };
    }

    const city = await this.citiesFacade.findLocationById(plan.cityId);

    if (!city) {
      return { success: false, reason: CITY_NOT_FOUND_REASON };
    }

    const franchisee = await this.franchiseesFacade.findActiveByCity(
      plan.cityId,
    );
    const splitSnapshot = buildCheckoutSplitSnapshot(franchisee);
    const minutesToExpire = this.resolveExpirationMinutes();

    const session = CheckoutSession.open({
      ownerId: plan.ownerId,
      establishmentId: plan.establishmentId,
      cityId: plan.cityId,
      intent: input.intent,
      catalogItemId: plan.catalogItemId,
      replacesSubscriptionId: plan.replacesSubscriptionId,
      amountCents: plan.amountCents,
      // Our clock owns the deadline: the Asaas response carries only
      // `minutesToExpire`, never an `expirationDate`.
      expiresAt: new Date(Date.now() + minutesToExpire * MS_PER_MINUTE),
      splitSnapshot,
    });

    // Built before the row exists so a malformed host cannot leave an orphan
    // PENDING session behind.
    const callback = buildCheckoutCallbackUrls({
      city,
      baseDomain: this.configService.getOrThrow<string>(
        'APP_PUBLIC_BASE_DOMAIN',
      ),
      sessionId: session.id,
    });

    // Persisted PENDING before the remote call: the row is what supplies the
    // `externalReference`, and it is also the trail that lets a failed creation
    // be marked FAILED instead of vanishing.
    await this.checkoutSessionRepository.save(session);

    let checkout: AsaasCheckout;

    try {
      checkout = await this.asaasProvider.createCheckout(
        buildCreateCheckoutInput({
          sessionId: session.id,
          plan,
          callback,
          splitSnapshot,
          minutesToExpire,
        }),
      );
    } catch (error) {
      const reason = await this.failSession(session, error);

      if (reason === null) {
        throw error;
      }

      return { success: false, reason };
    }

    session.attachAsaasCheckout({
      asaasCheckoutId: checkout.id,
      checkoutUrl: checkout.link,
    });
    await this.checkoutSessionRepository.save(session);

    return {
      success: true,
      result: {
        sessionId: session.id,
        checkoutUrl: checkout.link,
        expiresAt: session.expiresAt.toISOString(),
      },
    };
  }

  private resolvePlan(
    input: ICreateCheckoutSessionUseCaseRequestDto,
  ): Promise<PlanResult> {
    switch (input.intent) {
      case 'BASE_SUBSCRIPTION':
        return this.planBaseSubscription(input);
      case 'MODULE':
        return this.planModule(input);
      case 'SERVICE':
        return this.planService(input);
      case 'PAYMENT_METHOD_CHANGE':
        return this.planPaymentMethodChange(input);
      default: {
        const unsupported: never = input;
        throw new Error(
          `Unsupported checkout intent: ${JSON.stringify(unsupported)}`,
        );
      }
    }
  }

  /** Copied from `SubscribeEstablishmentUseCase`: priced city + single BASE. */
  private async planBaseSubscription(
    input: EstablishmentScopedInput,
  ): Promise<PlanResult> {
    const resolved = await this.establishmentsFacade.resolveForOwner(input);

    if (!resolved.success) {
      return resolved;
    }

    const establishment = resolved.establishment;
    const cityPrice = await this.cityPriceRepository.findByCityId(
      establishment.cityId,
    );

    if (!cityPrice) {
      return { success: false, reason: CITY_PRICE_NOT_CONFIGURED_REASON };
    }

    const subscriptions =
      await this.subscriptionRepository.findByEstablishmentId(establishment.id);
    const activeBase = subscriptions.find(
      (subscription) =>
        subscription.kind === 'BASE' && !subscription.isCanceled(),
    );

    if (activeBase) {
      return { success: false, reason: BASE_SUBSCRIPTION_ALREADY_EXISTS_REASON };
    }

    return {
      success: true,
      plan: {
        ownerId: establishment.ownerId,
        establishmentId: establishment.id,
        cityId: establishment.cityId,
        amountCents: cityPrice.monthlyPrice.toCents(),
        itemName: BASE_SUBSCRIPTION_ITEM_NAME,
        itemDescription: BASE_SUBSCRIPTION_ITEM_DESCRIPTION,
        chargeType: 'RECURRENT',
        billingTypes: RECURRENT_BILLING_TYPES,
        catalogItemId: null,
        replacesSubscriptionId: null,
        nextDueDate: formatAsaasDate(new Date()),
      },
    };
  }

  /** Copied from `ContractModuleUseCase`: base in force, active item, no dup. */
  private async planModule(
    input: EstablishmentScopedInput & { catalogItemId: string },
  ): Promise<PlanResult> {
    const resolved = await this.establishmentsFacade.resolveForOwner(input);

    if (!resolved.success) {
      return resolved;
    }

    const establishment = resolved.establishment;
    const billingStatusMap = await this.billingFacade.getBillingStatus([
      establishment.id,
    ]);
    const billingStatus = billingStatusMap.get(establishment.id);

    if (!billingStatus || !canContractModule(billingStatus.status)) {
      return { success: false, reason: BASE_SUBSCRIPTION_REQUIRED_REASON };
    }

    const catalogItemResult = await this.resolveCatalogItem(
      input.catalogItemId,
      'MODULE',
    );

    if (!catalogItemResult.success) {
      return catalogItemResult;
    }

    const subscriptions =
      await this.subscriptionRepository.findByEstablishmentId(establishment.id);
    const duplicateModule = subscriptions.find(
      (subscription) =>
        subscription.kind === 'MODULE' &&
        subscription.catalogItemId === input.catalogItemId &&
        !subscription.isCanceled(),
    );

    if (duplicateModule) {
      return { success: false, reason: MODULE_ALREADY_CONTRACTED_REASON };
    }

    const catalogItem = catalogItemResult.catalogItem;

    return {
      success: true,
      plan: {
        ownerId: establishment.ownerId,
        establishmentId: establishment.id,
        cityId: establishment.cityId,
        amountCents: catalogItem.price.toCents(),
        itemName: `Módulo — ${catalogItem.name}`,
        itemDescription: catalogItem.description ?? catalogItem.name,
        chargeType: 'RECURRENT',
        billingTypes: RECURRENT_BILLING_TYPES,
        catalogItemId: catalogItem.id,
        replacesSubscriptionId: null,
        nextDueDate: formatAsaasDate(new Date()),
      },
    };
  }

  /**
   * Copied from `PurchaseServiceUseCase`. It deliberately has no duplicate
   * check: a one-off service can be bought again.
   */
  private async planService(
    input: EstablishmentScopedInput & { catalogItemId: string },
  ): Promise<PlanResult> {
    const resolved = await this.establishmentsFacade.resolveForOwner(input);

    if (!resolved.success) {
      return resolved;
    }

    const establishment = resolved.establishment;
    const catalogItemResult = await this.resolveCatalogItem(
      input.catalogItemId,
      'SERVICE',
    );

    if (!catalogItemResult.success) {
      return catalogItemResult;
    }

    const catalogItem = catalogItemResult.catalogItem;

    return {
      success: true,
      plan: {
        ownerId: establishment.ownerId,
        establishmentId: establishment.id,
        cityId: establishment.cityId,
        amountCents: catalogItem.price.toCents(),
        itemName: `Serviço — ${catalogItem.name}`,
        itemDescription: catalogItem.description ?? catalogItem.name,
        chargeType: 'DETACHED',
        billingTypes: DETACHED_BILLING_TYPES,
        catalogItemId: catalogItem.id,
        replacesSubscriptionId: null,
        nextDueDate: null,
      },
    };
  }

  /**
   * Ownership rules copied from `ChangePaymentMethodUseCase`. The due date is
   * repeated, never recalculated: the replacement subscription must keep the
   * same cycle so the owner neither loses nor gains days (techspec §Fluxo de
   * troca de forma de pagamento).
   */
  private async planPaymentMethodChange(input: {
    ownerId: string;
    cityId: string;
    subscriptionId: string;
  }): Promise<PlanResult> {
    const subscription = await this.subscriptionRepository.findById(
      input.subscriptionId,
    );

    if (!subscription || subscription.isCanceled()) {
      return { success: false, reason: SUBSCRIPTION_NOT_FOUND_REASON };
    }

    const resolved = await this.establishmentsFacade.resolveForOwner({
      ownerId: input.ownerId,
      cityId: input.cityId,
      establishmentId: subscription.establishmentId,
    });

    if (!resolved.success) {
      return { success: false, reason: SUBSCRIPTION_FORBIDDEN_REASON };
    }

    if (!subscription.nextDueDate) {
      return {
        success: false,
        reason: SUBSCRIPTION_NEXT_DUE_DATE_UNAVAILABLE_REASON,
      };
    }

    const establishment = resolved.establishment;

    return {
      success: true,
      plan: {
        ownerId: establishment.ownerId,
        establishmentId: establishment.id,
        cityId: establishment.cityId,
        amountCents: subscription.contractedPrice.toCents(),
        itemName:
          subscription.kind === 'BASE'
            ? BASE_SUBSCRIPTION_ITEM_NAME
            : MODULE_ITEM_NAME_FALLBACK,
        itemDescription: PAYMENT_METHOD_CHANGE_ITEM_DESCRIPTION,
        chargeType: 'RECURRENT',
        billingTypes: RECURRENT_BILLING_TYPES,
        catalogItemId: null,
        replacesSubscriptionId: subscription.id,
        nextDueDate: formatAsaasDate(subscription.nextDueDate),
      },
    };
  }

  private async resolveCatalogItem(
    catalogItemId: string,
    expectedType: CatalogItemType,
  ): Promise<CatalogItemResult> {
    const catalogItem = await this.catalogItemRepository.findById(catalogItemId);

    if (!catalogItem) {
      return { success: false, reason: CATALOG_ITEM_NOT_FOUND_REASON };
    }

    if (!catalogItem.isContractable()) {
      return { success: false, reason: CATALOG_ITEM_NOT_CONTRACTABLE_REASON };
    }

    if (catalogItem.type !== expectedType) {
      return { success: false, reason: CATALOG_ITEM_INVALID_TYPE_REASON };
    }

    return { success: true, catalogItem };
  }

  /**
   * Marks the session FAILED so it never stays orphaned in PENDING, and lets a
   * new attempt through — FAILED is terminal, so it no longer holds the slot of
   * the partial unique index.
   */
  private async failSession(
    session: CheckoutSession,
    error: unknown,
  ): Promise<AsaasFailureReason | null> {
    const reason = toAsaasFailureReason(error);

    session.fail(reason ?? CHECKOUT_SESSION_CREATION_FAILED_REASON);
    await this.checkoutSessionRepository.save(session);

    return reason;
  }

  private resolveExpirationMinutes(): number {
    return this.configService.get<number>(
      'BILLING_CHECKOUT_EXPIRATION_MINUTES',
      DEFAULT_EXPIRATION_MINUTES,
    );
  }
}

function buildCreateCheckoutInput(input: {
  sessionId: string;
  plan: CheckoutPlan;
  callback: CheckoutCallbackInput;
  splitSnapshot: CheckoutSplitSnapshot | null;
  minutesToExpire: number;
}): CreateCheckoutInput {
  const payload: CreateCheckoutInput = {
    externalReference: input.sessionId,
    billingTypes: [...input.plan.billingTypes],
    chargeTypes: [input.plan.chargeType],
    minutesToExpire: input.minutesToExpire,
    items: [
      {
        name: input.plan.itemName,
        description: input.plan.itemDescription,
        valueCents: input.plan.amountCents,
      },
    ],
    callback: input.callback,
  };

  if (input.plan.nextDueDate) {
    payload.subscription = {
      cycle: 'MONTHLY',
      nextDueDate: input.plan.nextDueDate,
    };
  }

  // Omitted entirely when there is no franchisee wallet: an empty list or null
  // silently disables the split on the Asaas side.
  if (input.splitSnapshot) {
    payload.splits = [
      {
        walletId: input.splitSnapshot.walletId,
        percentageValue: input.splitSnapshot.percentageValue,
      },
    ];
  }

  return payload;
}

function toAsaasFailureReason(error: unknown): AsaasFailureReason | null {
  try {
    return mapAsaasProviderError(error);
  } catch {
    return null;
  }
}

function formatAsaasDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
