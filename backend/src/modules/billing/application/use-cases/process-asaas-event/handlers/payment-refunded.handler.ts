import { Injectable } from '@nestjs/common';

import type { AsaasWebhookPaymentPayload } from '~/modules/billing/application/gateways/asaas-webhook.types';
import { CommissionRegistrationService } from '~/modules/billing/application/services/commission-registration.service';
import { PaymentCreatedHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/payment-created.handler';
import { InvoiceRepository } from '~/modules/billing/domain/invoice-repository.port';

@Injectable()
export class PaymentRefundedHandler {
  constructor(
    private readonly paymentCreatedHandler: PaymentCreatedHandler,
    private readonly invoiceRepository: InvoiceRepository,
    private readonly commissionRegistrationService: CommissionRegistrationService,
  ) {}

  async handle(payment: AsaasWebhookPaymentPayload): Promise<void> {
    await this.paymentCreatedHandler.handle(payment);

    const invoice = await this.invoiceRepository.findByAsaasPaymentId(
      payment.id,
    );

    if (!invoice || invoice.status === 'REFUNDED') {
      return;
    }

    invoice.updateStatus('REFUNDED');
    await this.invoiceRepository.save(invoice);
    await this.commissionRegistrationService.markReversed(invoice.id);
  }
}

@Injectable()
export class PaymentDeletedHandler {
  constructor(
    private readonly paymentCreatedHandler: PaymentCreatedHandler,
    private readonly invoiceRepository: InvoiceRepository,
  ) {}

  async handle(payment: AsaasWebhookPaymentPayload): Promise<void> {
    await this.paymentCreatedHandler.handle(payment);

    const invoice = await this.invoiceRepository.findByAsaasPaymentId(
      payment.id,
    );

    if (!invoice || invoice.status === 'CANCELED') {
      return;
    }

    invoice.updateStatus('CANCELED');
    await this.invoiceRepository.save(invoice);
  }
}
