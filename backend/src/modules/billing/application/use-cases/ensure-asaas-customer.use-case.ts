import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { mapAsaasProviderError } from '~/modules/billing/application/helpers/map-asaas-provider-error';
import {
  AsaasCustomerRepository,
  type AsaasCustomerRecord,
} from '~/modules/billing/domain/asaas-customer-repository.port';
import type { AsaasFailureReason } from '~/modules/billing/domain/billing-reason-codes';

export interface EnsureAsaasCustomerInput {
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
}

export type EnsureAsaasCustomerOutput =
  | { success: true; asaasCustomerId: string }
  | { success: false; reason: AsaasFailureReason };

@Injectable()
export class EnsureAsaasCustomerUseCase extends AbstractUseCase<
  EnsureAsaasCustomerInput,
  EnsureAsaasCustomerOutput
> {
  constructor(
    private readonly asaasCustomerRepository: AsaasCustomerRepository,
    private readonly asaasProvider: AsaasProvider,
  ) {
    super();
  }

  async execute(
    input: EnsureAsaasCustomerInput,
  ): Promise<EnsureAsaasCustomerOutput> {
    const existing = await this.asaasCustomerRepository.findByOwnerId(
      input.ownerId,
    );

    if (existing) {
      return { success: true, asaasCustomerId: existing.asaasCustomerId };
    }

    try {
      const created = await this.asaasProvider.ensureCustomer({
        name: input.ownerName,
        email: input.ownerEmail,
        externalReference: input.ownerId,
      });

      const now = new Date();
      const record: AsaasCustomerRecord = {
        id: randomUUID(),
        ownerId: input.ownerId,
        asaasCustomerId: created.customerId,
        createdAt: now,
        updatedAt: now,
      };

      await this.asaasCustomerRepository.save(record);

      return { success: true, asaasCustomerId: created.customerId };
    } catch (error) {
      return { success: false, reason: mapAsaasProviderError(error) };
    }
  }
}
