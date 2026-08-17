import { BullModule } from '@nestjs/bullmq';
import { Module, forwardRef } from '@nestjs/common';

import { QUEUE_NAMES, isQueueWorkersEnabled } from '~/core/queue/queue.constants';
import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import { AuthModule } from '~/modules/auth/auth.module';
import {
  BillingFacade,
  BillingFacadeImpl,
} from '~/modules/billing/application/facades/billing.facade';
import { AsaasWebhookJobEnqueuer } from '~/modules/billing/application/gateways/asaas-webhook-job.enqueuer';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { CommissionRegistrationService } from '~/modules/billing/application/services/commission-registration.service';
import { EstablishmentBillingContextLoader } from '~/modules/billing/application/services/establishment-billing-context.loader';
import { FranchiseeCommissionQueryService } from '~/modules/billing/application/services/franchisee-commission-query.service';
import { SubscriptionSplitReconciler } from '~/modules/billing/application/services/subscription-split-reconciler.service';
import { CancelSubscriptionUseCase } from '~/modules/billing/application/use-cases/cancel-subscription.use-case';
import {
  CreateCatalogItemUseCase,
  ListCatalogItemsUseCase,
} from '~/modules/billing/application/use-cases/catalog-item.use-cases';
import { CreateCheckoutSessionUseCase } from '~/modules/billing/application/use-cases/create-checkout-session/create-checkout-session.use-case';
import { EnsureAsaasCustomerUseCase } from '~/modules/billing/application/use-cases/ensure-asaas-customer.use-case';
import { ExpireCheckoutSessionsUseCase } from '~/modules/billing/application/use-cases/expire-checkout-sessions/expire-checkout-sessions.use-case';
import { ExpireGracePeriodsUseCase } from '~/modules/billing/application/use-cases/expire-grace-periods/expire-grace-periods.use-case';
import { FulfillCheckoutSessionUseCase } from '~/modules/billing/application/use-cases/fulfill-checkout-session/fulfill-checkout-session.use-case';
import { GetCheckoutPreviewUseCase } from '~/modules/billing/application/use-cases/get-checkout-preview.use-case';
import { GetCheckoutSessionStatusUseCase } from '~/modules/billing/application/use-cases/get-checkout-session-status/get-checkout-session-status.use-case';
import { GetCityPriceUseCase } from '~/modules/billing/application/use-cases/get-city-price.use-case';
import { GetEstablishmentBillingOverviewUseCase } from '~/modules/billing/application/use-cases/get-establishment-billing-overview.use-case';
import { GetFranchiseeCommissionsSummaryUseCase } from '~/modules/billing/application/use-cases/get-franchisee-commissions-summary/get-franchisee-commissions-summary.use-case';
import { IngestAsaasWebhookUseCase } from '~/modules/billing/application/use-cases/ingest-asaas-webhook/ingest-asaas-webhook.use-case';
import { ListCityPricesUseCase } from '~/modules/billing/application/use-cases/list-city-prices.use-case';
import { ListEstablishmentInvoicesUseCase } from '~/modules/billing/application/use-cases/list-establishment-invoices/list-establishment-invoices.use-case';
import { ListFranchiseeClientsUseCase } from '~/modules/billing/application/use-cases/list-franchisee-clients/list-franchisee-clients.use-case';
import { ListFranchiseeCommissionsUseCase } from '~/modules/billing/application/use-cases/list-franchisee-commissions/list-franchisee-commissions.use-case';
import { ListWalletPendenciesUseCase } from '~/modules/billing/application/use-cases/list-wallet-pendencies.use-case';
import { NotifyTrialEndingUseCase } from '~/modules/billing/application/use-cases/notify-trial-ending/notify-trial-ending.use-case';
import { CheckoutLifecycleHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/checkout-lifecycle.handler';
import { CheckoutPaidHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/checkout-paid.handler';
import { PaymentConfirmedHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/payment-confirmed.handler';
import { PaymentCreatedHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/payment-created.handler';
import { PaymentOverdueHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/payment-overdue.handler';
import {
  PaymentDeletedHandler,
  PaymentRefundedHandler,
} from '~/modules/billing/application/use-cases/process-asaas-event/handlers/payment-refunded.handler';
import { SubscriptionCreatedHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/subscription-created.handler';
import { PaymentContextResolver } from '~/modules/billing/application/use-cases/process-asaas-event/payment-context.resolver';
import { ProcessAsaasEventUseCase } from '~/modules/billing/application/use-cases/process-asaas-event/process-asaas-event.use-case';
import { SetCityPriceUseCase } from '~/modules/billing/application/use-cases/set-city-price.use-case';
import { SyncEstablishmentBillingEligibilityUseCase } from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.use-case';
import { SyncSubscriptionSplitsUseCase } from '~/modules/billing/application/use-cases/sync-subscription-splits/sync-subscription-splits.use-case';
import { UpdateCatalogItemUseCase } from '~/modules/billing/application/use-cases/update-catalog-item.use-case';
import { AsaasCustomerRepository } from '~/modules/billing/domain/asaas-customer-repository.port';
import { CatalogItemRepository } from '~/modules/billing/domain/catalog-item-repository.port';
import { CityPriceRepository } from '~/modules/billing/domain/city-price-repository.port';
import { CommissionRepository } from '~/modules/billing/domain/commission-repository.port';
import { FranchiseeClientQueryRepository } from '~/modules/billing/domain/franchisee-client-query.port';
import { FranchiseeCommissionSourceRepository } from '~/modules/billing/domain/franchisee-commission-source.port';
import { InvoiceRepository } from '~/modules/billing/domain/invoice-repository.port';
import {
  ServicePurchaseRepository,
  SubscriptionRepository,
} from '~/modules/billing/domain/subscription-repository.port';
import { TrialEndingNotifier } from '~/modules/billing/domain/trial-ending-notifier.port';
import { TrialMaintenanceQueryRepository } from '~/modules/billing/domain/trial-maintenance-query.port';
import { TrialNotificationLedger } from '~/modules/billing/domain/trial-notification-ledger.port';
import { WebhookEventRepository } from '~/modules/billing/domain/webhook-event-repository.port';
import { AsaasWebhookController } from '~/modules/billing/infra/asaas-webhook.controller';
import { BillingAdminController } from '~/modules/billing/infra/billing-admin.controller';
import { AsaasWebhookProcessor } from '~/modules/billing/infra/consumers/asaas-webhook.processor';
import { BillingMaintenanceSchedulerService } from '~/modules/billing/infra/consumers/billing-maintenance-scheduler.service';
import { BillingMaintenanceProcessor } from '~/modules/billing/infra/consumers/billing-maintenance.processor';
import { BullMqAsaasWebhookJobEnqueuer } from '~/modules/billing/infra/consumers/bullmq-asaas-webhook-job.enqueuer';
import { BullMqSplitSyncJobEnqueuer } from '~/modules/billing/infra/consumers/bullmq-split-sync-job.enqueuer';
import { SplitSyncProcessor } from '~/modules/billing/infra/consumers/split-sync.processor';
import { SyncAsaasWebhookJobEnqueuer } from '~/modules/billing/infra/consumers/sync-asaas-webhook-job.enqueuer';
import { SyncSplitSyncJobEnqueuer } from '~/modules/billing/infra/consumers/sync-split-sync-job.enqueuer';
import { FranchiseeBillingController } from '~/modules/billing/infra/franchisee-billing.controller';
import { LoggingTrialEndingNotifier } from '~/modules/billing/infra/gateways/logging-trial-ending-notifier.service';
import { AsaasHttpProvider } from '~/modules/billing/infra/gateways/providers/asaas-http.provider';
import { DrizzleAsaasCustomerRepository } from '~/modules/billing/infra/gateways/repositories/drizzle-asaas-customer.repository';
import { DrizzleCatalogItemRepository } from '~/modules/billing/infra/gateways/repositories/drizzle-catalog-item.repository';
import { DrizzleCheckoutSessionRepository } from '~/modules/billing/infra/gateways/repositories/drizzle-checkout-session.repository';
import { DrizzleCityPriceRepository } from '~/modules/billing/infra/gateways/repositories/drizzle-city-price.repository';
import { DrizzleCommissionRepository } from '~/modules/billing/infra/gateways/repositories/drizzle-commission.repository';
import { DrizzleFranchiseeClientQueryRepository } from '~/modules/billing/infra/gateways/repositories/drizzle-franchisee-client-query.repository';
import { DrizzleFranchiseeCommissionSourceRepository } from '~/modules/billing/infra/gateways/repositories/drizzle-franchisee-commission-source.repository';
import { DrizzleInvoiceRepository } from '~/modules/billing/infra/gateways/repositories/drizzle-invoice.repository';
import {
  DrizzleServicePurchaseRepository,
  DrizzleSubscriptionRepository,
} from '~/modules/billing/infra/gateways/repositories/drizzle-subscription.repository';
import { DrizzleTrialMaintenanceQueryRepository } from '~/modules/billing/infra/gateways/repositories/drizzle-trial-maintenance-query.repository';
import { DrizzleWebhookEventRepository } from '~/modules/billing/infra/gateways/repositories/drizzle-webhook-event.repository';
import { InMemoryTrialNotificationLedger } from '~/modules/billing/infra/gateways/trial-notification-ledger.service';
import { AsaasWebhookGuard } from '~/modules/billing/infra/guards/asaas-webhook.guard';
import { OwnerBillingController } from '~/modules/billing/infra/owner-billing.controller';
import { CitiesModule } from '~/modules/cities/cities.module';
import { EstablishmentOwnersModule } from '~/modules/establishment-owners/establishment-owners.module';
import { EstablishmentsModule } from '~/modules/establishments/establishments.module';
import { FranchiseesModule } from '~/modules/franchisees/franchisees.module';

const queueWorkersEnabled = isQueueWorkersEnabled(process.env);

const queueImports = queueWorkersEnabled
  ? [
      BullModule.registerQueue({
        name: QUEUE_NAMES.ASAAS_WEBHOOKS,
      }),
      BullModule.registerQueue({
        name: QUEUE_NAMES.SPLIT_SYNC,
      }),
      BullModule.registerQueue({
        name: QUEUE_NAMES.BILLING_MAINTENANCE,
      }),
    ]
  : [];

const queueProviders = queueWorkersEnabled
  ? [
      AsaasWebhookProcessor,
      BullMqAsaasWebhookJobEnqueuer,
      SplitSyncProcessor,
      BullMqSplitSyncJobEnqueuer,
      BillingMaintenanceProcessor,
      BillingMaintenanceSchedulerService,
    ]
  : [SyncAsaasWebhookJobEnqueuer, SyncSplitSyncJobEnqueuer];

@Module({
  imports: [
    forwardRef(() => AuthModule),
    forwardRef(() => FranchiseesModule),
    EstablishmentsModule,
    EstablishmentOwnersModule,
    CitiesModule,
    ...queueImports,
  ],
  controllers: [
    BillingAdminController,
    OwnerBillingController,
    FranchiseeBillingController,
    AsaasWebhookController,
  ],
  providers: [
    GetCityPriceUseCase,
    SetCityPriceUseCase,
    ListCityPricesUseCase,
    CreateCatalogItemUseCase,
    ListCatalogItemsUseCase,
    UpdateCatalogItemUseCase,
    ListWalletPendenciesUseCase,
    GetEstablishmentBillingOverviewUseCase,
    GetCheckoutPreviewUseCase,
    GetCheckoutSessionStatusUseCase,
    EnsureAsaasCustomerUseCase,
    CancelSubscriptionUseCase,
    ListEstablishmentInvoicesUseCase,
    ListFranchiseeCommissionsUseCase,
    GetFranchiseeCommissionsSummaryUseCase,
    ListFranchiseeClientsUseCase,
    IngestAsaasWebhookUseCase,
    ProcessAsaasEventUseCase,
    SyncSubscriptionSplitsUseCase,
    SyncEstablishmentBillingEligibilityUseCase,
    ExpireGracePeriodsUseCase,
    ExpireCheckoutSessionsUseCase,
    NotifyTrialEndingUseCase,
    CommissionRegistrationService,
    EstablishmentBillingContextLoader,
    FranchiseeCommissionQueryService,
    SubscriptionSplitReconciler,
    PaymentContextResolver,
    PaymentCreatedHandler,
    PaymentConfirmedHandler,
    PaymentOverdueHandler,
    PaymentRefundedHandler,
    PaymentDeletedHandler,
    CheckoutPaidHandler,
    CheckoutLifecycleHandler,
    SubscriptionCreatedHandler,
    FulfillCheckoutSessionUseCase,
    CreateCheckoutSessionUseCase,
    AsaasWebhookGuard,
    ...queueProviders,
    {
      provide: AsaasWebhookJobEnqueuer,
      useExisting: queueWorkersEnabled
        ? BullMqAsaasWebhookJobEnqueuer
        : SyncAsaasWebhookJobEnqueuer,
    },
    {
      provide: SplitSyncJobEnqueuer,
      useExisting: queueWorkersEnabled
        ? BullMqSplitSyncJobEnqueuer
        : SyncSplitSyncJobEnqueuer,
    },
    {
      provide: BillingFacade,
      useClass: BillingFacadeImpl,
    },
    {
      provide: CityPriceRepository,
      useClass: DrizzleCityPriceRepository,
    },
    {
      provide: CatalogItemRepository,
      useClass: DrizzleCatalogItemRepository,
    },
    {
      provide: SubscriptionRepository,
      useClass: DrizzleSubscriptionRepository,
    },
    {
      provide: CheckoutSessionRepository,
      useClass: DrizzleCheckoutSessionRepository,
    },
    {
      provide: ServicePurchaseRepository,
      useClass: DrizzleServicePurchaseRepository,
    },
    {
      provide: AsaasCustomerRepository,
      useClass: DrizzleAsaasCustomerRepository,
    },
    {
      provide: InvoiceRepository,
      useClass: DrizzleInvoiceRepository,
    },
    {
      provide: CommissionRepository,
      useClass: DrizzleCommissionRepository,
    },
    {
      provide: FranchiseeClientQueryRepository,
      useClass: DrizzleFranchiseeClientQueryRepository,
    },
    {
      provide: FranchiseeCommissionSourceRepository,
      useClass: DrizzleFranchiseeCommissionSourceRepository,
    },
    {
      provide: WebhookEventRepository,
      useClass: DrizzleWebhookEventRepository,
    },
    {
      provide: TrialMaintenanceQueryRepository,
      useClass: DrizzleTrialMaintenanceQueryRepository,
    },
    {
      provide: TrialNotificationLedger,
      useClass: InMemoryTrialNotificationLedger,
    },
    {
      provide: TrialEndingNotifier,
      useClass: LoggingTrialEndingNotifier,
    },
    {
      provide: AsaasProvider,
      useClass: AsaasHttpProvider,
    },
    {
      provide: AsaasHttpProvider,
      useExisting: AsaasProvider,
    },
  ],
  exports: [
    AsaasProvider,
    AsaasHttpProvider,
    BillingFacade,
    CityPriceRepository,
    CatalogItemRepository,
    SubscriptionRepository,
    ServicePurchaseRepository,
    AsaasCustomerRepository,
    InvoiceRepository,
    CommissionRepository,
    WebhookEventRepository,
    SplitSyncJobEnqueuer,
  ],
})
export class BillingModule {}
