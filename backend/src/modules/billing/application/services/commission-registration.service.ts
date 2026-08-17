import { Injectable } from '@nestjs/common';

import type { AsaasWebhookPaymentPayload } from '~/modules/billing/application/gateways/asaas-webhook.types';
import { CommissionRepository } from '~/modules/billing/domain/commission-repository.port';
import { Commission } from '~/modules/billing/domain/commission.entity';
import type { Invoice } from '~/modules/billing/domain/invoice.entity';
import { extractEffectiveCommission } from '~/modules/billing/domain/services/commission-split.service';
import { FranchiseesFacade } from '~/modules/franchisees/application/facades/franchisees.facade';

@Injectable()
export class CommissionRegistrationService {
  constructor(
    private readonly commissionRepository: CommissionRepository,
    private readonly franchiseesFacade: FranchiseesFacade,
  ) {}

  async registerPending(
    invoice: Invoice,
    payment: AsaasWebhookPaymentPayload,
  ): Promise<void> {
    const existing = await this.commissionRepository.findByInvoiceId(
      invoice.id,
    );

    if (existing) {
      return;
    }

    await this.registerWithStatus(invoice, payment, 'PENDING');
  }

  async registerSettled(
    invoice: Invoice,
    payment: AsaasWebhookPaymentPayload,
  ): Promise<void> {
    const existing = await this.commissionRepository.findByInvoiceId(
      invoice.id,
    );

    if (existing) {
      existing.markSettled();
      await this.commissionRepository.save(existing);
      return;
    }

    await this.registerWithStatus(invoice, payment, 'SETTLED');
  }

  async markReversed(invoiceId: string): Promise<void> {
    const commission = await this.commissionRepository.findByInvoiceId(
      invoiceId,
    );

    if (!commission) {
      return;
    }

    commission.markReversed();
    await this.commissionRepository.save(commission);
  }

  private async registerWithStatus(
    invoice: Invoice,
    payment: AsaasWebhookPaymentPayload,
    status: 'PENDING' | 'SETTLED',
  ): Promise<void> {
    const franchisee = await this.franchiseesFacade.findActiveByCity(
      invoice.cityId,
    );

    const values = extractEffectiveCommission({
      payment,
      franchisee,
      invoiceId: invoice.id,
      establishmentId: invoice.establishmentId,
      cityId: invoice.cityId,
    });

    if (!values) {
      return;
    }

    const commission =
      status === 'PENDING'
        ? Commission.createPending(values)
        : Commission.createSettled(values);

    await this.commissionRepository.insert(commission);
  }
}
