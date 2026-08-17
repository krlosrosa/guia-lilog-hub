import { Injectable } from '@nestjs/common';

import type { AsaasWebhookPaymentPayload } from '~/modules/billing/application/gateways/asaas-webhook.types';
import { CommissionRegistrationService } from '~/modules/billing/application/services/commission-registration.service';
import { PaymentCreatedHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/payment-created.handler';
import { PaymentContextResolver } from '~/modules/billing/application/use-cases/process-asaas-event/payment-context.resolver';
import { SyncEstablishmentBillingEligibilityUseCase } from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.use-case';
import { InvoiceRepository } from '~/modules/billing/domain/invoice-repository.port';
import type { InvoiceStatus } from '~/modules/billing/domain/invoice.entity';
import { addDays } from '~/modules/billing/domain/services/billing-status.service';
import {
  ServicePurchaseRepository,
  SubscriptionRepository,
} from '~/modules/billing/domain/subscription-repository.port';

@Injectable()
export class PaymentConfirmedHandler {
  constructor(
    private readonly paymentCreatedHandler: PaymentCreatedHandler,
    private readonly paymentContextResolver: PaymentContextResolver,
    private readonly invoiceRepository: InvoiceRepository,
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly servicePurchaseRepository: ServicePurchaseRepository,
    private readonly commissionRegistrationService: CommissionRegistrationService,
    private readonly syncEstablishmentBillingEligibilityUseCase: SyncEstablishmentBillingEligibilityUseCase,
  ) {}

  async handle(
    payment: AsaasWebhookPaymentPayload,
    invoiceStatus: Extract<InvoiceStatus, 'CONFIRMED' | 'RECEIVED'>,
  ): Promise<void> {
    await this.paymentCreatedHandler.handle(payment);

    const context = await this.paymentContextResolver.resolve(payment);

    if (!context) {
      return;
    }

    const invoice = await this.invoiceRepository.findByAsaasPaymentId(
      payment.id,
    );

    if (invoice) {
      invoice.updateStatus(invoiceStatus, {
        paidAt: parsePaidAt(payment),
        invoiceUrl: context.invoiceUrl,
      });
      await this.invoiceRepository.save(invoice);

      if (invoiceStatus === 'CONFIRMED') {
        await this.commissionRegistrationService.registerPending(
          invoice,
          payment,
        );
      } else {
        await this.commissionRegistrationService.registerSettled(
          invoice,
          payment,
        );
      }
    }

    if (context.subscription) {
      const subscription = context.subscription;
      // Reactivation path: GRACE and SUSPENDED (post-maintenance job) both return to ACTIVE.
      subscription.confirmPayment({
        paidAt: parsePaidAt(payment) ?? new Date(),
        nextDueDate: computeNextDueDate(subscription.nextDueDate),
      });
      await this.subscriptionRepository.save(subscription);
    }

    if (context.servicePurchase) {
      context.servicePurchase.markPaid();
      await this.servicePurchaseRepository.save(context.servicePurchase);
    }

    await this.syncEstablishmentBillingEligibilityUseCase.executeSafely({
      establishmentIds: [context.establishmentId],
      source: 'WEBHOOK',
    });
  }
}

function parsePaidAt(payment: AsaasWebhookPaymentPayload): Date | null {
  const raw = payment.confirmedDate ?? payment.paymentDate;
  if (!raw) {
    return null;
  }

  return new Date(`${raw.slice(0, 10)}T00:00:00.000Z`);
}

function computeNextDueDate(current: Date | null): Date | null {
  if (!current) {
    return null;
  }

  return addDays(current, 30);
}
