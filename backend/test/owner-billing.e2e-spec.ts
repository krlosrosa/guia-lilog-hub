import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { CITY_CONTEXT_HEADER } from '~/common/city-context/city-context.constants';
import { calculateSkip } from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import type {
  AsaasCheckout,
  AsaasPayment,
  AsaasPaymentListItem,
  AsaasSubscription,
  CreateCheckoutInput,
  CreatePaymentInput,
  CreateSubscriptionInput,
  EnsureCustomerInput,
  ListCustomerPaymentsQuery,
  ListPaymentsQuery,
  SplitInput,
} from '~/modules/billing/application/gateways/providers/asaas.types';
import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { ExpireGracePeriodsUseCase } from '~/modules/billing/application/use-cases/expire-grace-periods/expire-grace-periods.use-case';
import {
  AsaasCustomerRepository,
  type AsaasCustomerRecord,
} from '~/modules/billing/domain/asaas-customer-repository.port';
import {
  BASE_SUBSCRIPTION_REQUIRED_REASON,
  CHECKOUT_SESSION_ALREADY_OPEN_REASON,
  CHECKOUT_SESSION_NOT_FOUND_REASON,
  MODULE_ALREADY_CONTRACTED_REASON,
} from '~/modules/billing/domain/billing-reason-codes';
import {
  CatalogItemRepository,
  type ListCatalogItemsQuery,
} from '~/modules/billing/domain/catalog-item-repository.port';
import { CatalogItem } from '~/modules/billing/domain/catalog-item.entity';
import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import {
  OPEN_CHECKOUT_SESSION_STATUSES,
  type CheckoutIntent,
} from '~/modules/billing/domain/checkout-session.types';
import {
  CityPriceRepository,
  type CityPriceDetailDto,
  type CityPricingListItemDto,
  type ListCityPricingQuery,
} from '~/modules/billing/domain/city-price-repository.port';
import { CityPrice } from '~/modules/billing/domain/city-price.entity';
import { InvoiceRepository } from '~/modules/billing/domain/invoice-repository.port';
import { Invoice } from '~/modules/billing/domain/invoice.entity';
import type {
  EstablishmentInvoiceListItemDto,
  ListEstablishmentInvoicesQuery,
  PaginatedEstablishmentInvoicesResult,
} from '~/modules/billing/domain/invoice.types';
import { ServicePurchase } from '~/modules/billing/domain/service-purchase.entity';
import { addDays } from '~/modules/billing/domain/services/billing-status.service';
import {
  ServicePurchaseRepository,
  SubscriptionRepository,
  type ServicePurchaseRecord,
} from '~/modules/billing/domain/subscription-repository.port';
import { Subscription } from '~/modules/billing/domain/subscription.entity';
import { OwnerBillingController } from '~/modules/billing/infra/owner-billing.controller';
import {
  CityRepository,
  type ListCitiesQuery,
  type ListCitiesResult,
} from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';
import { CompletenessService } from '~/modules/establishments/domain/completeness.service';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import {
  EstablishmentRepository,
  type EstablishmentListItem,
  type ListEstablishmentsQuery,
  type ListEstablishmentsResult,
} from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import {
  FranchiseeRepository,
  type ActiveFranchiseeByCityDto,
  type FranchiseeCityDto,
  type FranchiseeWalletPendencyDto,
  type ListFranchiseesQuery,
  type ListFranchiseesResult,
} from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

const SUPER_ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const SUPER_ADMIN_EMAIL = 'super.admin@example.com';
const OWNER_USER_ID = '33333333-3333-4333-8333-333333333333';
const OWNER_EMAIL = 'owner@example.com';
const OTHER_OWNER_USER_ID = '44444444-4444-4444-8444-444444444444';
const OTHER_OWNER_EMAIL = 'other.owner@example.com';
const CITY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ESTABLISHMENT_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const OTHER_ESTABLISHMENT_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const FRANCHISEE_ID = '22222222-2222-4222-8222-222222222222';
const FRANCHISEE_WALLET_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab';
const MODULE_CATALOG_ITEM_ID = '11111111-1111-4111-8111-111111111112';
const SERVICE_CATALOG_ITEM_ID = '11111111-1111-4111-8111-111111111113';
const INVOICE_PENDING_ID = '99999999-9999-4999-8999-999999999991';
const INVOICE_PAID_ID = '99999999-9999-4999-8999-999999999992';
const NO_FRANCHISEE_CITY_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const NO_FRANCHISEE_ESTABLISHMENT_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
/**
 * Belongs to the two pricing scenarios only. They used to share the
 * establishment with the subscription scenarios, and both the city price and
 * the base subscription written there decided their outcome.
 */
const PRICING_ESTABLISHMENT_ID = '21212121-2121-4121-8121-212121212121';
const CHECKOUT_BASE_ESTABLISHMENT_ID = '12121212-1212-4121-8121-121212121212';
const CHECKOUT_MODULE_ESTABLISHMENT_ID = '13131313-1313-4131-8131-131313131313';
const CHECKOUT_SERVICE_ESTABLISHMENT_ID = '14141414-1414-4141-8141-141414141414';
const CHECKOUT_CHANGE_ESTABLISHMENT_ID = '15151515-1515-4151-8151-151515151515';
const CHECKOUT_CHANGE_SUBSCRIPTION_ID = '16161616-1616-4161-8161-161616161616';
const CHECKOUT_STATUS_ESTABLISHMENT_ID = '17171717-1717-4171-8171-171717171717';
const CHECKOUT_FULFILLED_ESTABLISHMENT_ID =
  '20202020-2020-4202-8202-202020202020';
const CHECKOUT_FULFILLED_SUBSCRIPTION_ID =
  '18181818-1818-4181-8181-181818181818';
const CITY_MONTHLY_PRICE = 99.9;
const POLLING_REQUESTS_PER_MINUTE = 20;

/**
 * `@nestjs/throttler` writes the limits of `@Throttle` as metadata on the
 * handler and does not export the key. The suite replaces `ThrottlerGuard`
 * with a pass-through, so reading the metadata is what is left to prove the
 * polling route was sized on purpose.
 */
const THROTTLER_LIMIT_METADATA = 'THROTTLER:LIMITdefault';
const THROTTLER_TTL_METADATA = 'THROTTLER:TTLdefault';

class FakeAsaasProvider extends AsaasProvider {
  readonly customers = new Map<string, EnsureCustomerInput>();
  readonly subscriptions = new Map<string, CreateSubscriptionInput & { id: string }>();
  readonly payments = new Map<string, CreatePaymentInput & { id: string }>();
  readonly checkouts = new Map<string, CreateCheckoutInput & { id: string }>();
  readonly canceledCheckoutIds: string[] = [];
  lastCreateSubscriptionInput: CreateSubscriptionInput | null = null;
  lastCreatePaymentInput: CreateSubscriptionInput | null = null;
  lastCreateCheckoutInput: CreateCheckoutInput | null = null;

  async ensureCustomer(
    input: EnsureCustomerInput,
  ): Promise<{ customerId: string }> {
    const customerId = `cus_${input.externalReference ?? 'anonymous'}`;
    this.customers.set(customerId, input);
    return { customerId };
  }

  async createSubscription(
    input: CreateSubscriptionInput,
  ): Promise<AsaasSubscription> {
    const id = `sub_${input.externalReference ?? crypto.randomUUID()}`;
    this.lastCreateSubscriptionInput = input;
    this.subscriptions.set(id, { ...input, id });

    return {
      id,
      customerId: input.customerId,
      billingType: input.billingType,
      valueCents: input.valueCents,
      cycle: 'MONTHLY',
      status: 'ACTIVE',
      nextDueDate: input.nextDueDate,
    };
  }

  async updateSubscriptionSplit(_id: string, _split: SplitInput[]): Promise<void> {
    return undefined;
  }

  async cancelSubscription(id: string): Promise<void> {
    this.subscriptions.delete(id);
  }

  async createPayment(input: CreatePaymentInput): Promise<AsaasPayment> {
    const id = `pay_${input.externalReference ?? crypto.randomUUID()}`;
    this.lastCreatePaymentInput = input;
    this.payments.set(id, { ...input, id });

    return {
      id,
      customerId: input.customerId,
      billingType: input.billingType,
      valueCents: input.valueCents,
      status: 'PENDING',
      dueDate: input.dueDate,
    };
  }

  async updatePaymentSplit(_id: string, _split: SplitInput[]): Promise<void> {
    return undefined;
  }

  async createCheckout(input: CreateCheckoutInput): Promise<AsaasCheckout> {
    const id = crypto.randomUUID();
    this.lastCreateCheckoutInput = input;
    this.checkouts.set(id, { ...input, id });

    return {
      id,
      link: `https://sandbox.asaas.com/checkoutSession/show/${id}`,
      status: 'ACTIVE',
    };
  }

  async cancelCheckout(checkoutId: string): Promise<void> {
    this.canceledCheckoutIds.push(checkoutId);
  }

  async listCustomerPayments(
    _query: ListCustomerPaymentsQuery,
  ): Promise<AsaasPaymentListItem[]> {
    return [];
  }

  async listPayments(
    _query: ListPaymentsQuery,
  ): Promise<AsaasPaymentListItem[]> {
    return [];
  }
}

class InMemoryAsaasCustomerRepository extends AsaasCustomerRepository {
  private readonly store = new Map<string, AsaasCustomerRecord>();

  async findByOwnerId(ownerId: string): Promise<AsaasCustomerRecord | null> {
    return this.store.get(ownerId) ?? null;
  }

  async save(record: AsaasCustomerRecord): Promise<void> {
    this.store.set(record.ownerId, record);
  }
}

class InMemoryCityRepository extends CityRepository {
  private readonly store = new Map<string, City>();

  constructor(initial: City[] = []) {
    super();
    for (const city of initial) {
      this.store.set(city.id, city);
    }
  }

  async save(city: City): Promise<City> {
    this.store.set(city.id, city);
    return city;
  }

  async findById(id: string): Promise<City | null> {
    return this.store.get(id) ?? null;
  }

  async existsByNameAndState(): Promise<boolean> {
    return false;
  }

  async existsBySlug(): Promise<boolean> {
    return false;
  }

  async existsByHostname(): Promise<boolean> {
    return false;
  }

  async list(query: ListCitiesQuery): Promise<ListCitiesResult> {
    let items = [...this.store.values()];
    const total = items.length;
    const skip = calculateSkip(query.page, query.limit);
    items = items.slice(skip, skip + query.limit);
    return { items, total };
  }

  async findByHostname(): Promise<City | null> {
    return null;
  }

  async findActiveBySlug(): Promise<City | null> {
    return null;
  }

  async listActivePublic(): Promise<City[]> {
    return [...this.store.values()].filter((city) => city.isActive);
  }
}

class InMemoryCityPriceRepository extends CityPriceRepository {
  private readonly prices = new Map<string, CityPrice>();

  constructor(private readonly cityRepository: InMemoryCityRepository) {
    super();
  }

  async findByCityId(cityId: string): Promise<CityPrice | null> {
    return this.prices.get(cityId) ?? null;
  }

  async findByCityIds(cityIds: string[]): Promise<Map<string, CityPrice>> {
    const result = new Map<string, CityPrice>();

    for (const cityId of cityIds) {
      const price = this.prices.get(cityId);
      if (price) {
        result.set(cityId, price);
      }
    }

    return result;
  }

  async save(cityPrice: CityPrice): Promise<void> {
    this.prices.set(cityPrice.cityId, cityPrice);
  }

  /**
   * City pricing is shared across every scenario, and precifying a city is
   * what flips an expired trial from AWAITING_PRICING to SUSPENDED. Each test
   * sets the price it needs and this drops it again afterwards.
   */
  clear(): void {
    this.prices.clear();
  }

  async cityExists(cityId: string): Promise<boolean> {
    return (await this.cityRepository.findById(cityId)) !== null;
  }

  async getCityPriceDetail(cityId: string): Promise<CityPriceDetailDto | null> {
    const city = await this.cityRepository.findById(cityId);
    if (!city) {
      return null;
    }

    const price = this.prices.get(cityId);

    return {
      cityId: city.id,
      cityName: city.name.toString(),
      stateCode: city.stateCode.toString(),
      slug: city.slug.toString(),
      monthlyPrice: price ? price.monthlyPrice.toDecimalBrl() : null,
      pricingStatus: price ? 'PRICED' : 'AWAITING_PRICING',
      updatedAt: price ? price.updatedAt.toISOString() : null,
    };
  }

  async listCityPricing(
    query: ListCityPricingQuery,
  ): Promise<import('~/common/pagination/pagination').PaginatedResult<CityPricingListItemDto>> {
    const cities = [...(await this.cityRepository.list({ page: 1, limit: 1000 })).items];
    const data = cities.map((city) => {
      const price = this.prices.get(city.id);
      return {
        cityId: city.id,
        cityName: city.name.toString(),
        stateCode: city.stateCode.toString(),
        slug: city.slug.toString(),
        cityIsActive: city.isActive,
        monthlyPrice: price ? price.monthlyPrice.toDecimalBrl() : null,
        pricingStatus: price ? ('PRICED' as const) : ('AWAITING_PRICING' as const),
        updatedAt: price ? price.updatedAt.toISOString() : null,
      };
    });

    return {
      data,
      meta: {
        total: data.length,
        page: query.page,
        limit: query.limit,
        totalPages: 1,
      },
    };
  }
}

class InMemoryEstablishmentRepository extends EstablishmentRepository {
  private readonly store = new Map<string, Establishment>();

  constructor(initial: Establishment[] = []) {
    super();
    for (const establishment of initial) {
      this.store.set(establishment.id, establishment);
    }
  }

  async findById(id: string): Promise<Establishment | null> {
    const establishment = this.store.get(id);
    if (!establishment || establishment.deletedAt) {
      return null;
    }
    return establishment;
  }

  async findByIds(ids: string[]): Promise<Map<string, Establishment>> {
    const result = new Map<string, Establishment>();

    for (const id of ids) {
      const establishment = await this.findById(id);
      if (establishment) {
        result.set(id, establishment);
      }
    }

    return result;
  }

  async findByIdForOwner(
    id: string,
    ownerId: string,
    cityId: string,
  ): Promise<Establishment | null> {
    const establishment = await this.findById(id);
    if (!establishment) {
      return null;
    }

    if (
      establishment.ownerId !== ownerId ||
      establishment.cityId !== cityId
    ) {
      return null;
    }

    return establishment;
  }

  async save(establishment: Establishment): Promise<void> {
    this.store.set(establishment.id, establishment);
  }

  async applyBillingEligibility(
    rows: import('~/modules/establishments/domain/establishment-repository.port').ApplyBillingEligibilityRow[],
  ): Promise<number> {
    let updated = 0;

    for (const row of rows) {
      const establishment = this.store.get(row.establishmentId);
      if (!establishment) {
        continue;
      }

      establishment.applyBillingEligibility({
        billingEligible: row.eligible,
        billingEligibleUntil: row.eligibleUntil,
      });
      this.store.set(establishment.id, establishment);
      updated += 1;
    }

    return updated;
  }

  async updateCategoryId(): Promise<void> {}

  async existsSlugInCity(): Promise<boolean> {
    return false;
  }

  async listSlugsByCity(): Promise<string[]> {
    return [];
  }

  async list(query: ListEstablishmentsQuery): Promise<ListEstablishmentsResult> {
    let items = [...this.store.values()].filter(
      (establishment) =>
        !establishment.deletedAt &&
        establishment.ownerId === query.ownerId &&
        establishment.cityId === query.cityId,
    );

    const total = items.length;
    const skip = calculateSkip(query.page, query.limit);
    items = items.slice(skip, skip + query.limit);

    return {
      items: items.map((establishment) => this.toListItem(establishment)),
      total,
    };
  }

  async listPublicByCity(): Promise<{ items: []; total: 0 }> {
    return { items: [], total: 0 };
  }

  private toListItem(establishment: Establishment): EstablishmentListItem {
    const completenessInput = establishment.toCompletenessInput();

    return {
      id: establishment.id,
      name: establishment.name,
      category: completenessInput.category as EstablishmentListItem['category'],
      addressSummary: establishment.addressSummary(),
      isComplete: establishment.isComplete,
      isActive: establishment.isActive,
      resumeGroupHint: CompletenessService.resumeGroupHint(completenessInput),
    };
  }
}

class InMemorySubscriptionRepository extends SubscriptionRepository {
  private readonly store = new Map<string, Subscription>();

  constructor(initial: Subscription[] = []) {
    super();
    for (const subscription of initial) {
      this.store.set(subscription.id, subscription);
    }
  }

  async findById(id: string): Promise<Subscription | null> {
    return this.store.get(id) ?? null;
  }

  async findByAsaasSubscriptionId(
    asaasSubscriptionId: string,
  ): Promise<Subscription | null> {
    for (const subscription of this.store.values()) {
      if (subscription.asaasSubscriptionId === asaasSubscriptionId) {
        return subscription;
      }
    }

    return null;
  }

  async save(subscription: Subscription): Promise<void> {
    this.store.set(subscription.id, subscription);
  }

  async findBaseByEstablishmentIds(
    establishmentIds: string[],
  ): Promise<Map<string, Subscription>> {
    const result = new Map<string, Subscription>();

    for (const subscription of this.store.values()) {
      if (
        subscription.kind !== 'BASE' ||
        !establishmentIds.includes(subscription.establishmentId)
      ) {
        continue;
      }

      const existing = result.get(subscription.establishmentId);

      if (!existing) {
        result.set(subscription.establishmentId, subscription);
        continue;
      }

      if (existing.isCanceled() && !subscription.isCanceled()) {
        result.set(subscription.establishmentId, subscription);
      }
    }

    return result;
  }

  async findByEstablishmentId(
    establishmentId: string,
  ): Promise<Subscription[]> {
    return [...this.store.values()].filter(
      (subscription) => subscription.establishmentId === establishmentId,
    );
  }

  async findBillableByCityId(_cityId: string): Promise<Subscription[]> {
    return [...this.store.values()].filter(
      (subscription) => !subscription.isCanceled(),
    );
  }

  async findBaseInGraceWithExpiredGraceEnd(
    asOfDate: Date,
  ): Promise<Subscription[]> {
    const asOfDay = asOfDate.toISOString().slice(0, 10);

    return [...this.store.values()].filter((subscription) => {
      if (subscription.kind !== 'BASE' || subscription.status !== 'GRACE') {
        return false;
      }

      const graceEndsAt = subscription.graceEndsAt;
      if (!graceEndsAt) {
        return false;
      }

      return graceEndsAt.toISOString().slice(0, 10) < asOfDay;
    });
  }
}

class InMemoryServicePurchaseRepository extends ServicePurchaseRepository {
  private readonly store = new Map<string, ServicePurchase>();

  async findByEstablishmentId(
    establishmentId: string,
  ): Promise<ServicePurchaseRecord[]> {
    return [...this.store.values()]
      .filter((purchase) => purchase.establishmentId === establishmentId)
      .map((purchase) => ({
        id: purchase.id,
        establishmentId: purchase.establishmentId,
        catalogItemId: purchase.catalogItemId,
        catalogItemName: 'Serviço avulso',
        priceCents: purchase.price.toCents(),
        billingType: purchase.billingType,
        status: purchase.status,
      }));
  }

  async findByAsaasPaymentId(
    asaasPaymentId: string,
  ): Promise<ServicePurchase | null> {
    for (const purchase of this.store.values()) {
      if (purchase.asaasPaymentId === asaasPaymentId) {
        return purchase;
      }
    }

    return null;
  }

  async save(servicePurchase: ServicePurchase): Promise<void> {
    this.store.set(servicePurchase.id, servicePurchase);
  }
}

class InMemoryCatalogItemRepository extends CatalogItemRepository {
  private readonly store = new Map<string, CatalogItem>();

  constructor(initial: CatalogItem[] = []) {
    super();
    for (const item of initial) {
      this.store.set(item.id, item);
    }
  }

  async findById(id: string): Promise<CatalogItem | null> {
    return this.store.get(id) ?? null;
  }

  async save(catalogItem: CatalogItem): Promise<void> {
    this.store.set(catalogItem.id, catalogItem);
  }

  async list(
    query: ListCatalogItemsQuery,
  ): Promise<import('~/common/pagination/pagination').PaginatedResult<CatalogItem>> {
    let items = [...this.store.values()];

    if (query.type) {
      items = items.filter((item) => item.type === query.type);
    }

    if (query.isActive !== undefined) {
      items = items.filter((item) => item.isActive === query.isActive);
    }

    const total = items.length;
    const skip = calculateSkip(query.page, query.limit);
    items = items.slice(skip, skip + query.limit);

    return {
      data: items,
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }
}

class InMemoryFranchiseeRepository extends FranchiseeRepository {
  private activeByCity: ActiveFranchiseeByCityDto | null = null;
  private readonly franchisees = new Map<string, Franchisee>();

  constructor(initial: Franchisee[] = []) {
    super();
    for (const franchisee of initial) {
      this.franchisees.set(franchisee.id, franchisee);
    }
  }

  setActiveByCity(value: ActiveFranchiseeByCityDto | null): void {
    this.activeByCity = value;
  }

  async findById(id: string): Promise<Franchisee | null> {
    return this.franchisees.get(id) ?? null;
  }

  async findByUserId(): Promise<Franchisee | null> {
    return null;
  }

  async list(_query: ListFranchiseesQuery): Promise<ListFranchiseesResult> {
    return { items: [], total: 0 };
  }

  async save(franchisee: Franchisee): Promise<void> {
    this.franchisees.set(franchisee.id, franchisee);
  }

  async existsEmail(): Promise<boolean> {
    return false;
  }

  async hasActiveFranchiseeOnCity(): Promise<boolean> {
    return false;
  }

  async countCities(): Promise<number> {
    return 0;
  }

  async linkCity(): Promise<void> {
    return undefined;
  }

  async unlinkCity(): Promise<void> {
    return undefined;
  }

  async swapCity(): Promise<void> {
    return undefined;
  }

  async listCitiesByFranchiseeId(): Promise<FranchiseeCityDto[]> {
    return [];
  }

  async findActiveByCity(): Promise<ActiveFranchiseeByCityDto | null> {
    return this.activeByCity;
  }

  async listActiveWithoutWallet(): Promise<FranchiseeWalletPendencyDto[]> {
    const items: FranchiseeWalletPendencyDto[] = [];

    for (const franchisee of this.franchisees.values()) {
      if (franchisee.isActive && !franchisee.asaasWalletId) {
        items.push({
          franchiseeId: franchisee.id,
          name: franchisee.name.toString(),
          email: 'franqueado@example.com',
          phone: franchisee.phone.toString(),
          commissionRate: franchisee.commissionRate.toNumber(),
          cityCount: 1,
        });
      }
    }

    return items;
  }

  async existsWalletId(): Promise<boolean> {
    return false;
  }
}

class InMemoryCheckoutSessionRepository extends CheckoutSessionRepository {
  readonly sessions = new Map<string, CheckoutSession>();

  async findById(id: string): Promise<CheckoutSession | null> {
    return this.sessions.get(id) ?? null;
  }

  async findByAsaasCheckoutId(
    asaasCheckoutId: string,
  ): Promise<CheckoutSession | null> {
    for (const session of this.sessions.values()) {
      if (session.asaasCheckoutId === asaasCheckoutId) {
        return session;
      }
    }

    return null;
  }

  /** Mirrors the partial unique index of `billing.checkout_sessions`. */
  async findOpenByIntent(criteria: {
    establishmentId: string;
    intent: CheckoutIntent;
    catalogItemId: string | null;
  }): Promise<CheckoutSession | null> {
    for (const session of this.sessions.values()) {
      if (
        session.establishmentId === criteria.establishmentId &&
        session.intent === criteria.intent &&
        session.catalogItemId === criteria.catalogItemId &&
        OPEN_CHECKOUT_SESSION_STATUSES.includes(session.status)
      ) {
        return session;
      }
    }

    return null;
  }

  async findByStatusAndExpiredBefore(): Promise<CheckoutSession[]> {
    return [];
  }

  async save(session: CheckoutSession): Promise<void> {
    this.sessions.set(session.id, session);
  }

  clear(): void {
    this.sessions.clear();
  }
}

class InMemoryInvoiceRepository extends InvoiceRepository {
  readonly invoices = new Map<string, Invoice>();

  constructor(initial: Invoice[] = []) {
    super();
    for (const invoice of initial) {
      this.invoices.set(invoice.id, invoice);
    }
  }

  async findById(id: string): Promise<Invoice | null> {
    return this.invoices.get(id) ?? null;
  }

  async findByAsaasPaymentId(
    asaasPaymentId: string,
  ): Promise<Invoice | null> {
    for (const invoice of this.invoices.values()) {
      if (invoice.asaasPaymentId === asaasPaymentId) {
        return invoice;
      }
    }

    return null;
  }

  async listByEstablishment(
    query: ListEstablishmentInvoicesQuery,
  ): Promise<PaginatedEstablishmentInvoicesResult> {
    const filtered = [...this.invoices.values()].filter((invoice) => {
      if (invoice.establishmentId !== query.establishmentId) {
        return false;
      }

      if (query.status === 'PAID') {
        return invoice.status === 'CONFIRMED' || invoice.status === 'RECEIVED';
      }

      if (query.status === 'OPEN') {
        return invoice.status === 'PENDING' || invoice.status === 'OVERDUE';
      }

      if (query.status) {
        return invoice.status === query.status;
      }

      if (query.dueDateFrom) {
        const dueDate = invoice.dueDate.toISOString().slice(0, 10);
        if (dueDate < query.dueDateFrom) {
          return false;
        }
      }

      if (query.dueDateTo) {
        const dueDate = invoice.dueDate.toISOString().slice(0, 10);
        if (dueDate > query.dueDateTo) {
          return false;
        }
      }

      return true;
    });

    filtered.sort((left, right) => {
      const sortBy = query.sortBy ?? 'dueDate';
      const sortOrder = query.sortOrder ?? 'desc';
      const direction = sortOrder === 'asc' ? 1 : -1;

      if (sortBy === 'amount') {
        return (left.amount.toCents() - right.amount.toCents()) * direction;
      }

      if (sortBy === 'status') {
        return left.status.localeCompare(right.status) * direction;
      }

      return (left.dueDate.getTime() - right.dueDate.getTime()) * direction;
    });

    const total = filtered.length;
    const skip = calculateSkip(query.page, query.limit);
    const pageItems = filtered.slice(skip, skip + query.limit);

    return {
      data: pageItems.map((invoice) => this.toListItem(invoice)),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
      summary: this.buildSummary(filtered),
    };
  }

  async save(invoice: Invoice): Promise<void> {
    this.invoices.set(invoice.id, invoice);
  }

  private toListItem(invoice: Invoice): EstablishmentInvoiceListItemDto {
    return {
      id: invoice.id,
      dueDate: invoice.dueDate.toISOString().slice(0, 10),
      paidAt: invoice.paidAt?.toISOString() ?? null,
      description: 'Mensalidade Guia Comercial',
      billingType: invoice.billingType,
      paymentMethodLabel:
        invoice.billingType === 'PIX' ? 'Pix' : 'Cartão de crédito',
      amount: invoice.amount.toDecimalBrl(),
      status: invoice.status,
      invoiceUrl: invoice.invoiceUrl,
    };
  }

  private buildSummary(
    invoices: Invoice[],
  ): PaginatedEstablishmentInvoicesResult['summary'] {
    const paid = invoices.filter(
      (invoice) =>
        invoice.status === 'CONFIRMED' || invoice.status === 'RECEIVED',
    );
    const open = invoices.filter(
      (invoice) =>
        invoice.status === 'PENDING' || invoice.status === 'OVERDUE',
    );
    const nextPending = open
      .filter((invoice) => invoice.status === 'PENDING')
      .sort((left, right) => left.dueDate.getTime() - right.dueDate.getTime())[0];

    return {
      paidTotalLast12Months: paid.reduce(
        (sum, invoice) => sum + invoice.amount.toDecimalBrl(),
        0,
      ),
      paidCountLast12Months: paid.length,
      openTotal: open.reduce(
        (sum, invoice) => sum + invoice.amount.toDecimalBrl(),
        0,
      ),
      openCount: open.length,
      nextScheduledDueDate: nextPending
        ? nextPending.dueDate.toISOString().slice(0, 10)
        : null,
      nextScheduledAmount: nextPending
        ? nextPending.amount.toDecimalBrl()
        : null,
    };
  }
}

describe('Owner billing (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let cityPriceRepository: InMemoryCityPriceRepository;
  let fakeAsaasProvider: FakeAsaasProvider;
  let franchiseeRepository: InMemoryFranchiseeRepository;
  let subscriptionRepository: InMemorySubscriptionRepository;
  let servicePurchaseRepository: InMemoryServicePurchaseRepository;
  let invoiceRepository: InMemoryInvoiceRepository;
  let checkoutSessionRepository: InMemoryCheckoutSessionRepository;

  const pendingInvoice = new Invoice({
    id: INVOICE_PENDING_ID,
    asaasPaymentId: 'pay_pending_invoice',
    establishmentId: ESTABLISHMENT_ID,
    cityId: CITY_ID,
    amountCents: 9900,
    billingType: 'PIX',
    status: 'OVERDUE',
    dueDate: new Date('2026-08-10T00:00:00.000Z'),
  });

  const paidInvoice = new Invoice({
    id: INVOICE_PAID_ID,
    asaasPaymentId: 'pay_paid_invoice',
    establishmentId: ESTABLISHMENT_ID,
    cityId: CITY_ID,
    amountCents: 12800,
    billingType: 'CREDIT_CARD',
    status: 'RECEIVED',
    dueDate: new Date('2026-08-05T00:00:00.000Z'),
    paidAt: new Date('2026-08-05T12:00:00.000Z'),
    invoiceUrl: 'https://sandbox.asaas.com/i/paid',
  });

  const otherOwnerInvoice = new Invoice({
    id: '88888888-8888-4888-8888-888888888888',
    asaasPaymentId: 'pay_other_owner',
    establishmentId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    cityId: CITY_ID,
    amountCents: 9900,
    billingType: 'PIX',
    status: 'PENDING',
    dueDate: new Date('2026-08-12T00:00:00.000Z'),
  });

  const owner = EstablishmentOwner.createNew({
    userId: OWNER_USER_ID,
    name: 'Owner Name',
  });

  const otherOwner = EstablishmentOwner.createNew({
    userId: OTHER_OWNER_USER_ID,
    name: 'Other Owner',
  });

  beforeAll(async () => {
    fakeAsaasProvider = new FakeAsaasProvider();
    franchiseeRepository = new InMemoryFranchiseeRepository([
      new Franchisee({
        id: FRANCHISEE_ID,
        userId: '55555555-5555-4555-8555-555555555555',
        name: 'Franqueado Curitiba',
        phone: '41999999999',
        commissionRate: 10,
        isActive: true,
        asaasWalletId: FRANCHISEE_WALLET_ID,
      }),
      new Franchisee({
        id: '66666666-6666-4666-8666-666666666666',
        userId: '77777777-7777-4777-8777-777777777777',
        name: 'Franqueado Sem Wallet',
        phone: '41988888888',
        commissionRate: 8,
        isActive: true,
        asaasWalletId: null,
      }),
    ]);

    const cityRepository = new InMemoryCityRepository([
      new City({
        id: CITY_ID,
        name: 'Curitiba',
        stateCode: 'PR',
        slug: 'curitiba-pr',
        country: 'Brasil',
        isActive: true,
      }),
      new City({
        id: NO_FRANCHISEE_CITY_ID,
        name: 'Londrina',
        stateCode: 'PR',
        slug: 'londrina-pr',
        country: 'Brasil',
        isActive: true,
      }),
    ]);

    cityPriceRepository = new InMemoryCityPriceRepository(cityRepository);

    const freshEstablishment = new Establishment({
      id: ESTABLISHMENT_ID,
      ownerId: owner.id,
      cityId: CITY_ID,
      name: 'Fresh Shop',
      slug: 'fresh-shop',
      isComplete: true,
      isActive: true,
      createdAt: new Date(),
    });

    const expiredTrialEstablishment = new Establishment({
      id: OTHER_ESTABLISHMENT_ID,
      ownerId: owner.id,
      cityId: CITY_ID,
      name: 'Expired Trial Shop',
      slug: 'expired-trial-shop',
      isComplete: true,
      isActive: true,
      createdAt: new Date(Date.now() - 20 * 86_400_000),
    });

    const pricingEstablishment = new Establishment({
      id: PRICING_ESTABLISHMENT_ID,
      ownerId: owner.id,
      cityId: CITY_ID,
      name: 'Pricing Shop',
      slug: 'pricing-shop',
      isComplete: true,
      isActive: true,
      createdAt: new Date(Date.now() - 20 * 86_400_000),
    });

    const noFranchiseeEstablishment = new Establishment({
      id: NO_FRANCHISEE_ESTABLISHMENT_ID,
      ownerId: owner.id,
      cityId: NO_FRANCHISEE_CITY_ID,
      name: 'Londrina Shop',
      slug: 'londrina-shop',
      isComplete: true,
      isActive: true,
      createdAt: new Date(Date.now() - 20 * 86_400_000),
    });

    // One establishment per checkout-session scenario: creating a session
    // depends on the billing status and on the subscriptions already attached
    // to the establishment, so sharing a fixture here would recreate exactly
    // the order dependency this suite had.
    const checkoutSessionEstablishments = [
      CHECKOUT_BASE_ESTABLISHMENT_ID,
      CHECKOUT_MODULE_ESTABLISHMENT_ID,
      CHECKOUT_SERVICE_ESTABLISHMENT_ID,
      CHECKOUT_CHANGE_ESTABLISHMENT_ID,
      CHECKOUT_STATUS_ESTABLISHMENT_ID,
      CHECKOUT_FULFILLED_ESTABLISHMENT_ID,
    ].map(
      (id, index) =>
        new Establishment({
          id,
          ownerId: owner.id,
          cityId: CITY_ID,
          name: `Checkout Session Shop ${index + 1}`,
          slug: `checkout-session-shop-${index + 1}`,
          isComplete: true,
          isActive: true,
          createdAt: new Date(),
        }),
    );

    const establishmentRepository = new InMemoryEstablishmentRepository([
      freshEstablishment,
      expiredTrialEstablishment,
      pricingEstablishment,
      noFranchiseeEstablishment,
      ...checkoutSessionEstablishments,
    ]);

    subscriptionRepository = new InMemorySubscriptionRepository();
    servicePurchaseRepository = new InMemoryServicePurchaseRepository();
    checkoutSessionRepository = new InMemoryCheckoutSessionRepository();
    invoiceRepository = new InMemoryInvoiceRepository([
      pendingInvoice,
      paidInvoice,
      otherOwnerInvoice,
    ]);

    const catalogItemRepository = new InMemoryCatalogItemRepository([
      new CatalogItem({
        id: MODULE_CATALOG_ITEM_ID,
        type: 'MODULE',
        name: 'Destaque Premium',
        description: 'Módulo mensal',
        priceCents: 2990,
        isActive: true,
      }),
      new CatalogItem({
        id: SERVICE_CATALOG_ITEM_ID,
        type: 'SERVICE',
        name: 'Banner Avulso',
        description: 'Serviço único',
        priceCents: 4990,
        isActive: true,
      }),
    ]);

    const usersByEmail = new Map([
      [
        SUPER_ADMIN_EMAIL,
        new User({
          id: SUPER_ADMIN_ID,
          email: SUPER_ADMIN_EMAIL,
          passwordHash: '$2b$12$hashed',
          role: 'SUPER_ADMIN',
        }),
      ],
      [
        OWNER_EMAIL,
        new User({
          id: OWNER_USER_ID,
          email: OWNER_EMAIL,
          passwordHash: null,
          authProvider: 'GOOGLE',
          externalId: 'google-sub-owner',
          role: 'ESTABLISHMENT_OWNER',
        }),
      ],
      [
        OTHER_OWNER_EMAIL,
        new User({
          id: OTHER_OWNER_USER_ID,
          email: OTHER_OWNER_EMAIL,
          passwordHash: null,
          authProvider: 'GOOGLE',
          externalId: 'google-sub-other',
          role: 'ESTABLISHMENT_OWNER',
        }),
      ],
    ]);

    const ownersByUserId = new Map([
      [OWNER_USER_ID, owner],
      [OTHER_OWNER_USER_ID, otherOwner],
    ]);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DrizzleService)
      .useValue({
        db: {},
        onModuleInit: async (): Promise<void> => undefined,
        onModuleDestroy: async (): Promise<void> => undefined,
      })
      .overrideProvider(UserRepository)
      .useValue({
        findByEmail: vi.fn(async (email: string) =>
          usersByEmail.get(email) ?? null,
        ),
        findById: vi.fn(async (id: string) => {
          for (const user of usersByEmail.values()) {
            if (user.id === id) {
              return user;
            }
          }
          return null;
        }),
        save: vi.fn(async (user: User) => user),
      })
      .overrideProvider(EstablishmentOwnerRepository)
      .useValue({
        findByUserId: vi.fn(
          async (userId: string) => ownersByUserId.get(userId) ?? null,
        ),
        save: vi.fn(async (item: EstablishmentOwner) => item),
      })
      .overrideProvider(CityRepository)
      .useValue(cityRepository)
      .overrideProvider(CityPriceRepository)
      .useValue(cityPriceRepository)
      .overrideProvider(EstablishmentRepository)
      .useValue(establishmentRepository)
      .overrideProvider(SubscriptionRepository)
      .useValue(subscriptionRepository)
      .overrideProvider(ServicePurchaseRepository)
      .useValue(servicePurchaseRepository)
      .overrideProvider(CatalogItemRepository)
      .useValue(catalogItemRepository)
      .overrideProvider(FranchiseeRepository)
      .useValue(franchiseeRepository)
      .overrideProvider(AsaasProvider)
      .useValue(fakeAsaasProvider)
      .overrideProvider(AsaasCustomerRepository)
      .useValue(new InMemoryAsaasCustomerRepository())
      .overrideProvider(InvoiceRepository)
      .useValue(invoiceRepository)
      .overrideProvider(CheckoutSessionRepository)
      .useValue(checkoutSessionRepository)
      .overrideProvider(PasswordHasher)
      .useValue({
        compare: vi.fn(async () => true),
        hash: vi.fn(async (plain: string) => `hashed:${plain}`),
      })
      .overrideProvider(LoginLockService)
      .useValue({
        isLocked: vi.fn().mockResolvedValue(false),
        recordFailure: vi.fn().mockResolvedValue(undefined),
        clearFailures: vi.fn().mockResolvedValue(undefined),
        onModuleInit: vi.fn(),
        onModuleDestroy: vi.fn(),
      })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: (): boolean => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix('api');
    await app.init();

    jwtService = moduleRef.get(JwtService);
  });

  /**
   * Everything below is mutable state shared by the whole suite, and a test
   * that leaves it dirty changes the outcome of the next one — that is how
   * `scenario 2` started reading SUSPENDED instead of AWAITING_PRICING. Each
   * scenario now sets up what it needs and gives it back here.
   */
  afterEach(() => {
    cityPriceRepository.clear();
    franchiseeRepository.setActiveByCity(null);
    checkoutSessionRepository.clear();
    fakeAsaasProvider.lastCreateCheckoutInput = null;
  });

  afterAll(async () => {
    await app.close();
  });

  function tokenFor(user: {
    id: string;
    email: string;
    role: string;
  }): string {
    return jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  }

  it('scenario 1 — new establishment shows TRIAL with vitrine eligibility', async () => {
    const token = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const response = await request(app.getHttpServer())
      .get(`/api/v1/billing/establishments/${ESTABLISHMENT_ID}/overview`)
      .set('Authorization', `Bearer ${token}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(200);

    expect(response.body.overview).toMatchObject({
      establishmentId: ESTABLISHMENT_ID,
      status: 'TRIAL',
      isVitrineEligible: true,
    });
    expect(response.body.overview.trialDaysRemaining).toBeGreaterThanOrEqual(14);
    expect(response.body.overview.trialDaysRemaining).toBeLessThanOrEqual(15);
    expect(response.body.overview.paymentMethod).toEqual({
      billingType: null,
      cardBrand: null,
      cardLast4: null,
    });
  });

  it('returns checkout preview quote for priced city', async () => {
    const adminToken = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    await request(app.getHttpServer())
      .put(`/api/v1/billing/cities/${CITY_ID}/price`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ monthlyPrice: 99.9 })
      .expect(200);

    franchiseeRepository.setActiveByCity({
      franchiseeId: FRANCHISEE_ID,
      franchiseeName: 'Franquia Teste',
      commissionRate: 10,
      walletId: FRANCHISEE_WALLET_ID,
    });

    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const response = await request(app.getHttpServer())
      .get(
        `/api/v1/billing/establishments/${ESTABLISHMENT_ID}/checkout-preview`,
      )
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(200);

    expect(response.body.quote).toMatchObject({
      monthlyPrice: 99.9,
      split: {
        franchiseeName: 'Franquia Teste',
        cityLabel: expect.stringMatching(/\//),
        commissionRate: 10,
        commissionAmount: 9.99,
      },
    });
    expect(response.body.quote.nextCycleDate).toEqual(expect.any(String));
  });

  it('scenario 2 — expired trial without city price returns AWAITING_PRICING', async () => {
    const token = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const response = await request(app.getHttpServer())
      .get(`/api/v1/billing/establishments/${PRICING_ESTABLISHMENT_ID}/overview`)
      .set('Authorization', `Bearer ${token}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(200);

    expect(response.body.overview).toMatchObject({
      establishmentId: PRICING_ESTABLISHMENT_ID,
      status: 'AWAITING_PRICING',
      isVitrineEligible: true,
      trialDaysRemaining: null,
    });
  });

  it('returns SUSPENDED after super admin sets city price for expired trial', async () => {
    const adminToken = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    await request(app.getHttpServer())
      .put(`/api/v1/billing/cities/${CITY_ID}/price`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ monthlyPrice: 99.9 })
      .expect(200);

    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const response = await request(app.getHttpServer())
      .get(`/api/v1/billing/establishments/${PRICING_ESTABLISHMENT_ID}/overview`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(200);

    expect(response.body.overview.status).toBe('SUSPENDED');
    expect(response.body.overview.isVitrineEligible).toBe(false);
  });

  it('returns 403 when owner accesses another owner establishment', async () => {
    const foreignEstablishment = new Establishment({
      id: '99999999-9999-4999-8999-999999999999',
      ownerId: otherOwner.id,
      cityId: CITY_ID,
      name: 'Foreign Shop',
      slug: 'foreign-shop',
      isComplete: true,
      isActive: true,
    });

    const establishmentRepository = app.get(EstablishmentRepository);
    await establishmentRepository.save(foreignEstablishment);

    const token = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const response = await request(app.getHttpServer())
      .get(
        `/api/v1/billing/establishments/${foreignEstablishment.id}/overview`,
      )
      .set('Authorization', `Bearer ${token}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(403);

    expect(response.body.reason).toBe(ESTABLISHMENT_FORBIDDEN_REASON);
  });

  it('lists active catalog items for establishment owner', async () => {
    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/billing/catalog?limit=100')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(200);

    expect(response.body.data.length).toBeGreaterThanOrEqual(1);
    expect(response.body.data.every((item: { isActive: boolean }) => item.isActive)).toBe(
      true,
    );
  });

  it('scenario 3 — legacy subscribe route is gone', async () => {
    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    await request(app.getHttpServer())
      .post(`/api/v1/billing/establishments/${OTHER_ESTABLISHMENT_ID}/subscription`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .send({ billingType: 'PIX' })
      .expect(404);
  });

  it('scenario 6 — grace maintenance suspends subscription and payment reactivates it', async () => {
    const adminToken = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    await request(app.getHttpServer())
      .put(`/api/v1/billing/cities/${CITY_ID}/price`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ monthlyPrice: 89.9 })
      .expect(200);

    const graceEstablishment = new Establishment({
      id: '66666666-6666-4666-8666-666666666661',
      ownerId: owner.id,
      cityId: CITY_ID,
      name: 'Grace Maintenance Shop',
      slug: 'grace-maintenance-shop',
      isComplete: true,
      isActive: true,
      createdAt: new Date(Date.now() - 20 * 86_400_000),
    });

    await app.get(EstablishmentRepository).save(graceEstablishment);

    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    await subscriptionRepository.save(
      Subscription.createBaseFromCheckout({
        establishmentId: graceEstablishment.id,
        billingType: 'PIX',
        contractedPriceCents: 8990,
        asaasSubscriptionId: 'sub_grace_maintenance',
        nextDueDate: new Date('2026-08-01T00:00:00.000Z'),
      }),
    );

    const subscriptions = await subscriptionRepository.findByEstablishmentId(
      graceEstablishment.id,
    );
    const baseSubscription = subscriptions.find(
      (subscription) => subscription.kind === 'BASE',
    );
    expect(baseSubscription).toBeDefined();

    const dueDate = new Date('2026-08-01T00:00:00.000Z');
    baseSubscription!.enterGrace(addDays(dueDate, 10));
    await subscriptionRepository.save(baseSubscription!);

    const maintenanceReferenceDate = new Date('2026-08-12T00:00:00.000Z');
    const expireGracePeriodsUseCase = app.get(ExpireGracePeriodsUseCase);
    const firstRun = await expireGracePeriodsUseCase.execute({
      referenceDate: maintenanceReferenceDate,
    });
    expect(firstRun.suspendedCount).toBe(1);

    const suspendedOverview = await request(app.getHttpServer())
      .get(`/api/v1/billing/establishments/${graceEstablishment.id}/overview`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(200);

    expect(suspendedOverview.body.overview).toMatchObject({
      status: 'SUSPENDED',
      isVitrineEligible: false,
    });

    const secondRun = await expireGracePeriodsUseCase.execute({
      referenceDate: maintenanceReferenceDate,
    });
    expect(secondRun.suspendedCount).toBe(0);

    const suspendedSubscription = await subscriptionRepository.findById(
      baseSubscription!.id,
    );
    suspendedSubscription!.confirmPayment({
      paidAt: maintenanceReferenceDate,
      nextDueDate: addDays(dueDate, 30),
    });
    await subscriptionRepository.save(suspendedSubscription!);

    const reactivatedOverview = await request(app.getHttpServer())
      .get(`/api/v1/billing/establishments/${graceEstablishment.id}/overview`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(200);

    expect(reactivatedOverview.body.overview).toMatchObject({
      status: 'ACTIVE',
      isVitrineEligible: true,
    });
  });

  it('scenario 8 — legacy subscribe route is gone for cities without franchisee', async () => {
    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    await request(app.getHttpServer())
      .post(
        `/api/v1/billing/establishments/${NO_FRANCHISEE_ESTABLISHMENT_ID}/subscription`,
      )
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, NO_FRANCHISEE_CITY_ID)
      .send({ billingType: 'PIX' })
      .expect(404);
  });

  it('scenario 8 — wallet pendencies remain visible to super admin', async () => {
    franchiseeRepository.setActiveByCity({
      franchiseeId: '66666666-6666-4666-8666-666666666666',
      franchiseeName: 'Franquia Sem Wallet',
      commissionRate: 8,
      walletId: null,
    });

    const adminToken = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const pendencies = await request(app.getHttpServer())
      .get('/api/v1/billing/pendencies/wallets')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(pendencies.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          franchiseeId: '66666666-6666-4666-8666-666666666666',
        }),
      ]),
    );
  });

  it('scenario 7 — rejects module checkout without active base or trial', async () => {
    const suspendedEstablishment = new Establishment({
      id: '77777777-7777-4777-8777-777777777777',
      ownerId: owner.id,
      cityId: CITY_ID,
      name: 'Suspended Module Shop',
      slug: 'suspended-module-shop',
      isComplete: true,
      isActive: true,
      createdAt: new Date(Date.now() - 20 * 86_400_000),
    });

    await app.get(EstablishmentRepository).save(suspendedEstablishment);

    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const response = await request(app.getHttpServer())
      .post(
        `/api/v1/billing/establishments/${suspendedEstablishment.id}/checkout-sessions`,
      )
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .send({
        intent: 'MODULE',
        catalogItemId: MODULE_CATALOG_ITEM_ID,
      })
      .expect(400);

    expect(response.body.reason).toBe(BASE_SUBSCRIPTION_REQUIRED_REASON);
  });

  it('scenario 7 — opens module checkout with active base, blocks duplicate and cancels at cycle end', async () => {
    franchiseeRepository.setActiveByCity({
      franchiseeId: FRANCHISEE_ID,
      franchiseeName: 'Franquia Teste',
      commissionRate: 10,
      walletId: FRANCHISEE_WALLET_ID,
    });

    const adminToken = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    await request(app.getHttpServer())
      .put(`/api/v1/billing/cities/${CITY_ID}/price`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ monthlyPrice: 99.9 })
      .expect(200);

    const baseSubscription = Subscription.createBaseFromCheckout({
      establishmentId: OTHER_ESTABLISHMENT_ID,
      billingType: 'PIX',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_module_base',
      nextDueDate: new Date('2026-09-14T00:00:00.000Z'),
    });
    await subscriptionRepository.save(baseSubscription);

    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const contractResponse = await request(app.getHttpServer())
      .post(
        `/api/v1/billing/establishments/${OTHER_ESTABLISHMENT_ID}/checkout-sessions`,
      )
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .send({
        intent: 'MODULE',
        catalogItemId: MODULE_CATALOG_ITEM_ID,
      })
      .expect(201);

    expect(contractResponse.body.sessionId).toEqual(expect.any(String));
    expect(contractResponse.body.checkoutUrl).toEqual(expect.any(String));
    expect(fakeAsaasProvider.lastCreateCheckoutInput?.chargeTypes).toEqual([
      'RECURRENT',
    ]);

    const moduleSubscription = Subscription.createModuleFromCheckout({
      establishmentId: OTHER_ESTABLISHMENT_ID,
      catalogItemId: MODULE_CATALOG_ITEM_ID,
      billingType: 'PIX',
      contractedPriceCents: 2990,
      asaasSubscriptionId: 'sub_module_contracted',
      nextDueDate: new Date('2026-09-14T00:00:00.000Z'),
    });
    await subscriptionRepository.save(moduleSubscription);

    const duplicateResponse = await request(app.getHttpServer())
      .post(
        `/api/v1/billing/establishments/${OTHER_ESTABLISHMENT_ID}/checkout-sessions`,
      )
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .send({
        intent: 'MODULE',
        catalogItemId: MODULE_CATALOG_ITEM_ID,
      })
      .expect(400);

    expect(duplicateResponse.body.reason).toBe(MODULE_ALREADY_CONTRACTED_REASON);

    const cancelResponse = await request(app.getHttpServer())
      .delete(`/api/v1/billing/subscriptions/${moduleSubscription.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(200);

    expect(cancelResponse.body.result.subscription).toMatchObject({
      id: moduleSubscription.id,
      status: 'CANCELED',
    });

    const overview = await request(app.getHttpServer())
      .get(`/api/v1/billing/establishments/${OTHER_ESTABLISHMENT_ID}/overview`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(200);

    expect(overview.body.overview.activeModules).toEqual([]);
  });

  it('scenario 31 — cancels base subscription with optional reason and cascades modules', async () => {
    const baseSubscription = Subscription.createBaseFromCheckout({
      establishmentId: ESTABLISHMENT_ID,
      billingType: 'CREDIT_CARD',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_cancel_base',
      nextDueDate: new Date('2026-09-14T00:00:00.000Z'),
    });
    const moduleSubscription = Subscription.createModuleFromCheckout({
      establishmentId: ESTABLISHMENT_ID,
      catalogItemId: MODULE_CATALOG_ITEM_ID,
      billingType: 'CREDIT_CARD',
      contractedPriceCents: 2990,
      asaasSubscriptionId: 'sub_cancel_module',
      nextDueDate: new Date('2026-09-14T00:00:00.000Z'),
    });

    await subscriptionRepository.save(baseSubscription);
    await subscriptionRepository.save(moduleSubscription);

    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const cancelResponse = await request(app.getHttpServer())
      .delete(`/api/v1/billing/subscriptions/${baseSubscription.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .send({
        reason: 'Preço acima do esperado',
        notes: 'Valor alto para o retorno.',
      })
      .expect(200);

    expect(cancelResponse.body.result.subscription).toMatchObject({
      id: baseSubscription.id,
      status: 'CANCELED',
      paidUntil: '2026-09-14',
    });
    expect(cancelResponse.body.result.canceledModuleSubscriptionIds).toEqual([
      moduleSubscription.id,
    ]);

    const persistedBase = await subscriptionRepository.findById(
      baseSubscription.id,
    );
    const persistedModule = await subscriptionRepository.findById(
      moduleSubscription.id,
    );

    expect(persistedBase?.cancellationReason).toBe('Preço acima do esperado');
    expect(persistedBase?.cancellationNotes).toBe('Valor alto para o retorno.');
    expect(persistedModule?.cancellationReason).toBeNull();
    expect(persistedModule?.isCanceled()).toBe(true);
  });

  it('scenario 31 — cancels without body remains retrocompatible', async () => {
    const baseSubscription = Subscription.createBaseFromCheckout({
      establishmentId: OTHER_ESTABLISHMENT_ID,
      billingType: 'PIX',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_cancel_no_body',
      nextDueDate: new Date('2026-09-14T00:00:00.000Z'),
    });
    await subscriptionRepository.save(baseSubscription);

    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    await request(app.getHttpServer())
      .delete(`/api/v1/billing/subscriptions/${baseSubscription.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(200);

    const persisted = await subscriptionRepository.findById(baseSubscription.id);
    expect(persisted?.cancellationReason).toBeNull();
    expect(persisted?.cancellationNotes).toBeNull();
  });

  it('scenario 31 — rejects cancellation for another owner subscription', async () => {
    const foreignSubscription = Subscription.createBaseFromCheckout({
      establishmentId: OTHER_ESTABLISHMENT_ID,
      billingType: 'PIX',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_foreign_cancel',
      nextDueDate: new Date('2026-09-14T00:00:00.000Z'),
    });
    await subscriptionRepository.save(foreignSubscription);

    const otherOwnerToken = tokenFor({
      id: OTHER_OWNER_USER_ID,
      email: OTHER_OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    await request(app.getHttpServer())
      .delete(`/api/v1/billing/subscriptions/${foreignSubscription.id}`)
      .set('Authorization', `Bearer ${otherOwnerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .send({ reason: 'Outro' })
      .expect(403);

    expect(foreignSubscription.isCanceled()).toBe(false);
  });

  it('scenario 7 — legacy service purchase route is gone', async () => {
    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    await request(app.getHttpServer())
      .post(
        `/api/v1/billing/establishments/${ESTABLISHMENT_ID}/services`,
      )
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .send({
        catalogItemId: SERVICE_CATALOG_ITEM_ID,
        billingType: 'PIX',
      })
      .expect(404);
  });

  it('scenario 17 — lists establishment invoices locally without calling Asaas', async () => {
    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const response = await request(app.getHttpServer())
      .get(`/api/v1/billing/establishments/${ESTABLISHMENT_ID}/invoices`)
      .query({ page: 1, limit: 20, status: 'OPEN' })
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(200);

    expect(response.body.data).toEqual([
      expect.objectContaining({
        id: INVOICE_PENDING_ID,
        status: 'OVERDUE',
        amount: 99,
      }),
    ]);
    expect(response.body.meta.total).toBe(1);
    expect(response.body.summary.openCount).toBe(1);
  });

  it('scenario 17 — filters paid invoices and paginates results', async () => {
    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const response = await request(app.getHttpServer())
      .get(`/api/v1/billing/establishments/${ESTABLISHMENT_ID}/invoices`)
      .query({ status: 'PAID', sortBy: 'dueDate', sortOrder: 'desc' })
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(200);

    expect(response.body.data).toEqual([
      expect.objectContaining({
        id: INVOICE_PAID_ID,
        status: 'RECEIVED',
        invoiceUrl: 'https://sandbox.asaas.com/i/paid',
      }),
    ]);
  });

  it('scenario 17 — legacy invoice pix route is gone', async () => {
    const ownerToken = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    await request(app.getHttpServer())
      .get(`/api/v1/billing/invoices/${INVOICE_PENDING_ID}/pix`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(404);
  });

  it('scenario 17 — blocks invoice access for another owner', async () => {
    const otherOwnerToken = tokenFor({
      id: OTHER_OWNER_USER_ID,
      email: OTHER_OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    await request(app.getHttpServer())
      .get(`/api/v1/billing/establishments/${ESTABLISHMENT_ID}/invoices`)
      .set('Authorization', `Bearer ${otherOwnerToken}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(403);
  });

  describe('removed legacy billing routes', () => {
    it('returns 404 for direct subscription, payment-method change and catalog purchases', async () => {
      const ownerToken = tokenFor({
        id: OWNER_USER_ID,
        email: OWNER_EMAIL,
        role: 'ESTABLISHMENT_OWNER',
      });

      await request(app.getHttpServer())
        .post(`/api/v1/billing/establishments/${ESTABLISHMENT_ID}/subscription`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set(CITY_CONTEXT_HEADER, CITY_ID)
        .send({ billingType: 'PIX' })
        .expect(404);

      await request(app.getHttpServer())
        .put(`/api/v1/billing/subscriptions/${CHECKOUT_CHANGE_SUBSCRIPTION_ID}/payment-method`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set(CITY_CONTEXT_HEADER, CITY_ID)
        .send({ billingType: 'CREDIT_CARD' })
        .expect(404);

      await request(app.getHttpServer())
        .post(`/api/v1/billing/establishments/${ESTABLISHMENT_ID}/modules`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set(CITY_CONTEXT_HEADER, CITY_ID)
        .send({
          intent: 'MODULE',
          catalogItemId: MODULE_CATALOG_ITEM_ID,
        })
        .expect(404);

      await request(app.getHttpServer())
        .post(`/api/v1/billing/establishments/${ESTABLISHMENT_ID}/services`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set(CITY_CONTEXT_HEADER, CITY_ID)
        .send({
          intent: 'SERVICE',
          catalogItemId: SERVICE_CATALOG_ITEM_ID,
        })
        .expect(404);
    });
  });

  describe('checkout sessions', () => {
    const ownerCredentials = {
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    };

    const otherOwnerCredentials = {
      id: OTHER_OWNER_USER_ID,
      email: OTHER_OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    };

    async function priceCity(): Promise<void> {
      await cityPriceRepository.save(
        CityPrice.createNew({
          cityId: CITY_ID,
          monthlyPrice: CITY_MONTHLY_PRICE,
        }),
      );
    }

    function createEstablishmentSession(
      establishmentId: string,
      body: Record<string, unknown>,
      credentials = ownerCredentials,
    ) {
      return request(app.getHttpServer())
        .post(
          `/api/v1/billing/establishments/${establishmentId}/checkout-sessions`,
        )
        .set('Authorization', `Bearer ${tokenFor(credentials)}`)
        .set(CITY_CONTEXT_HEADER, CITY_ID)
        .send(body);
    }

    function getSessionStatus(sessionId: string, credentials = ownerCredentials) {
      return request(app.getHttpServer())
        .get(`/api/v1/billing/checkout-sessions/${sessionId}`)
        .set('Authorization', `Bearer ${tokenFor(credentials)}`)
        .set(CITY_CONTEXT_HEADER, CITY_ID);
    }

    it('creates a BASE_SUBSCRIPTION session and rejects a second open one for the same intent', async () => {
      await priceCity();

      const response = await createEstablishmentSession(
        CHECKOUT_BASE_ESTABLISHMENT_ID,
        { intent: 'BASE_SUBSCRIPTION' },
      ).expect(201);

      expect(response.body).toEqual({
        sessionId: expect.any(String),
        checkoutUrl: expect.stringContaining(
          'https://sandbox.asaas.com/checkoutSession/show/',
        ),
        expiresAt: expect.any(String),
      });

      const sentToAsaas = fakeAsaasProvider.lastCreateCheckoutInput;
      expect(sentToAsaas?.externalReference).toBe(response.body.sessionId);
      expect(sentToAsaas?.chargeTypes).toEqual(['RECURRENT']);
      expect(sentToAsaas?.callback.successUrl).toBe(
        `http://curitiba-pr.localhost:3000/assinaturas/checkout/sucesso?session=${response.body.sessionId}`,
      );
      // Decisão de 2026-08-14: nenhum dado do pagador vai para o Asaas.
      expect(sentToAsaas).not.toHaveProperty('customerId');
      expect(sentToAsaas).not.toHaveProperty('customerData');

      const duplicate = await createEstablishmentSession(
        CHECKOUT_BASE_ESTABLISHMENT_ID,
        { intent: 'BASE_SUBSCRIPTION' },
      ).expect(400);

      expect(duplicate.body.reason).toBe(CHECKOUT_SESSION_ALREADY_OPEN_REASON);
    });

    it('creates a MODULE session as a recurring card-only charge', async () => {
      const response = await createEstablishmentSession(
        CHECKOUT_MODULE_ESTABLISHMENT_ID,
        { intent: 'MODULE', catalogItemId: MODULE_CATALOG_ITEM_ID },
      ).expect(201);

      expect(response.body.sessionId).toEqual(expect.any(String));
      expect(fakeAsaasProvider.lastCreateCheckoutInput?.chargeTypes).toEqual([
        'RECURRENT',
      ]);
      expect(fakeAsaasProvider.lastCreateCheckoutInput?.billingTypes).toEqual([
        'CREDIT_CARD',
      ]);
      expect(fakeAsaasProvider.lastCreateCheckoutInput?.items[0]).toMatchObject({
        valueCents: 2990,
      });
    });

    it('creates a SERVICE session as a one-off charge that keeps Pix available', async () => {
      const response = await createEstablishmentSession(
        CHECKOUT_SERVICE_ESTABLISHMENT_ID,
        { intent: 'SERVICE', catalogItemId: SERVICE_CATALOG_ITEM_ID },
      ).expect(201);

      expect(response.body.sessionId).toEqual(expect.any(String));
      expect(fakeAsaasProvider.lastCreateCheckoutInput?.chargeTypes).toEqual([
        'DETACHED',
      ]);
      expect(fakeAsaasProvider.lastCreateCheckoutInput?.billingTypes).toEqual([
        'CREDIT_CARD',
        'PIX',
      ]);
      expect(
        fakeAsaasProvider.lastCreateCheckoutInput?.subscription,
      ).toBeUndefined();
    });

    it('creates a PAYMENT_METHOD_CHANGE session preserving the current due date', async () => {
      await subscriptionRepository.save(
        new Subscription({
          id: CHECKOUT_CHANGE_SUBSCRIPTION_ID,
          establishmentId: CHECKOUT_CHANGE_ESTABLISHMENT_ID,
          kind: 'BASE',
          status: 'ACTIVE',
          billingType: 'PIX',
          contractedPriceCents: 9990,
          asaasSubscriptionId: 'sub_payment_method_change',
          nextDueDate: new Date('2026-09-10T00:00:00.000Z'),
        }),
      );

      const response = await request(app.getHttpServer())
        .post(
          `/api/v1/billing/subscriptions/${CHECKOUT_CHANGE_SUBSCRIPTION_ID}/checkout-sessions`,
        )
        .set('Authorization', `Bearer ${tokenFor(ownerCredentials)}`)
        .set(CITY_CONTEXT_HEADER, CITY_ID)
        .expect(201);

      expect(response.body.sessionId).toEqual(expect.any(String));
      expect(fakeAsaasProvider.lastCreateCheckoutInput?.subscription).toEqual({
        cycle: 'MONTHLY',
        nextDueDate: '2026-09-10',
      });
    });

    it('rejects intents and fields the route does not accept', async () => {
      // A troca de forma de pagamento é da rota de assinatura.
      await createEstablishmentSession(CHECKOUT_BASE_ESTABLISHMENT_ID, {
        intent: 'PAYMENT_METHOD_CHANGE',
      }).expect(400);

      await createEstablishmentSession(CHECKOUT_BASE_ESTABLISHMENT_ID, {
        intent: 'MODULE',
      }).expect(400);

      await createEstablishmentSession(CHECKOUT_BASE_ESTABLISHMENT_ID, {
        intent: 'BASE_SUBSCRIPTION',
        billingType: 'PIX',
      }).expect(400);

      expect(fakeAsaasProvider.lastCreateCheckoutInput).toBeNull();
    });

    it('blocks another owner from opening a session on someone else establishment', async () => {
      await priceCity();

      const response = await createEstablishmentSession(
        CHECKOUT_BASE_ESTABLISHMENT_ID,
        { intent: 'BASE_SUBSCRIPTION' },
        otherOwnerCredentials,
      ).expect(403);

      expect(response.body.reason).toBe(ESTABLISHMENT_FORBIDDEN_REASON);
      expect(fakeAsaasProvider.lastCreateCheckoutInput).toBeNull();
    });

    it('returns the pending status to the owner and 404 to anyone else', async () => {
      await priceCity();

      const created = await createEstablishmentSession(
        CHECKOUT_STATUS_ESTABLISHMENT_ID,
        { intent: 'BASE_SUBSCRIPTION' },
      ).expect(201);

      const sessionId = created.body.sessionId as string;

      const status = await getSessionStatus(sessionId).expect(200);

      expect(status.body).toEqual({
        sessionId,
        intent: 'BASE_SUBSCRIPTION',
        status: 'PENDING',
        checkoutUrl: created.body.checkoutUrl,
        expiresAt: created.body.expiresAt,
        billingType: null,
        subscriptionId: null,
      });

      const foreign = await getSessionStatus(
        sessionId,
        otherOwnerCredentials,
      ).expect(404);

      expect(foreign.body.reason).toBe(CHECKOUT_SESSION_NOT_FOUND_REASON);
    });

    it('hides the checkout url once fulfilled and points at the resulting subscription', async () => {
      await priceCity();

      const created = await createEstablishmentSession(
        CHECKOUT_FULFILLED_ESTABLISHMENT_ID,
        { intent: 'BASE_SUBSCRIPTION' },
      ).expect(201);

      const sessionId = created.body.sessionId as string;
      const asaasSubscriptionId = 'sub_fulfilled_checkout_session';

      // The fulfillment of task 8.0 is what writes this row; the session only
      // reads it back, so the subscription is set up by hand here.
      await subscriptionRepository.save(
        new Subscription({
          id: CHECKOUT_FULFILLED_SUBSCRIPTION_ID,
          establishmentId: CHECKOUT_FULFILLED_ESTABLISHMENT_ID,
          kind: 'BASE',
          status: 'ACTIVE',
          billingType: 'CREDIT_CARD',
          contractedPriceCents: 9990,
          asaasSubscriptionId,
          nextDueDate: new Date('2026-09-14T00:00:00.000Z'),
        }),
      );

      const session = await checkoutSessionRepository.findById(sessionId);
      session!.markFulfilled({ asaasSubscriptionId });
      await checkoutSessionRepository.save(session!);

      const status = await getSessionStatus(sessionId).expect(200);

      expect(status.body).toMatchObject({
        sessionId,
        status: 'FULFILLED',
        checkoutUrl: null,
        billingType: 'CREDIT_CARD',
        subscriptionId: CHECKOUT_FULFILLED_SUBSCRIPTION_ID,
      });
    });

    it('answers 404 for a session id that does not exist', async () => {
      const response = await getSessionStatus(
        '19191919-1919-4191-8191-191919191919',
      ).expect(404);

      expect(response.body.reason).toBe(CHECKOUT_SESSION_NOT_FOUND_REASON);
    });

    it('sizes the status throttle above the polling rate and keeps creation on the checkout throttle', () => {
      const statusHandler =
        OwnerBillingController.prototype.getCheckoutSessionStatus;
      const createHandler =
        OwnerBillingController.prototype.createEstablishmentCheckoutSession;

      const statusLimit = Reflect.getMetadata(
        THROTTLER_LIMIT_METADATA,
        statusHandler,
      ) as number;
      const statusTtl = Reflect.getMetadata(
        THROTTLER_TTL_METADATA,
        statusHandler,
      ) as number;
      const createLimit = Reflect.getMetadata(
        THROTTLER_LIMIT_METADATA,
        createHandler,
      ) as number;

      expect(statusTtl).toBe(60_000);
      expect(statusLimit).toBeGreaterThan(POLLING_REQUESTS_PER_MINUTE);
      expect(createLimit).toBeLessThanOrEqual(POLLING_REQUESTS_PER_MINUTE);
    });
  });
});
