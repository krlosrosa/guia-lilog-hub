import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AsaasWebhookPaymentPayload } from '~/modules/billing/application/gateways/asaas-webhook.types';
import { PaymentCreatedHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/payment-created.handler';
import { PaymentContextResolver } from '~/modules/billing/application/use-cases/process-asaas-event/payment-context.resolver';
import { SyncEstablishmentBillingEligibilityUseCase } from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.use-case';
import { InvoiceRepository } from '~/modules/billing/domain/invoice-repository.port';
import { addDays } from '~/modules/billing/domain/services/billing-status.service';
import { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';

@Injectable()
export class PaymentOverdueHandler {
  constructor(
    private readonly paymentCreatedHandler: PaymentCreatedHandler,
    private readonly paymentContextResolver: PaymentContextResolver,
    private readonly invoiceRepository: InvoiceRepository,
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly configService: ConfigService,
    private readonly syncEstablishmentBillingEligibilityUseCase: SyncEstablishmentBillingEligibilityUseCase,
  ) {}

  async handle(payment: AsaasWebhookPaymentPayload): Promise<void> {
    await this.paymentCreatedHandler.handle(payment);

    const context = await this.paymentContextResolver.resolve(payment);

    if (!context) {
      return;
    }

    const invoice = await this.invoiceRepository.findByAsaasPaymentId(
      payment.id,
    );

    if (invoice && invoice.status !== 'OVERDUE') {
      invoice.updateStatus('OVERDUE');
      await this.invoiceRepository.save(invoice);
    }

    if (!context.subscription || context.subscription.kind !== 'BASE') {
      return;
    }

    const graceDays = this.configService.get<number>('BILLING_GRACE_DAYS', 10);
    const graceEndsAt = addDays(context.dueDate, graceDays);
    context.subscription.enterGrace(graceEndsAt);
    await this.subscriptionRepository.save(context.subscription);

    await this.syncEstablishmentBillingEligibilityUseCase.executeSafely({
      establishmentIds: [context.establishmentId],
      source: 'WEBHOOK',
    });
  }
}
