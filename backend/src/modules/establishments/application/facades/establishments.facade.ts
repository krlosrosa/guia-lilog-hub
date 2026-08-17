import { Injectable } from '@nestjs/common';

import {
  TaxonomyRepository,
  type EstablishmentSemanticSource,
} from '~/modules/discovery/domain/taxonomy-repository.port';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import {
  resolveEstablishmentForTenant,
  type ResolveEstablishmentForTenantResult,
} from '~/modules/establishments/application/resolve-establishment-for-tenant';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import type { BillingStatusSource } from '~/modules/establishments/domain/establishment.entity';

export interface EstablishmentBillingContextDto {
  establishmentId: string;
  ownerId: string;
  cityId: string;
  createdAt: Date;
  isActive: boolean;
  isComplete: boolean;
}

export interface ApplyBillingEligibilityInput {
  establishmentId: string;
  status: string;
  eligible: boolean;
  eligibleUntil: Date | null;
  source: BillingStatusSource;
}

export interface EstablishmentRegistrationContextDto {
  establishmentId: string;
  name: string;
  cityId: string;
}

export abstract class EstablishmentsFacade {
  abstract resolveForOwner(
    input: EstablishmentScopedInput,
  ): Promise<ResolveEstablishmentForTenantResult>;

  abstract findRegistrationContextById(
    establishmentId: string,
  ): Promise<EstablishmentRegistrationContextDto | null>;

  abstract findBillingContextsByIds(
    establishmentIds: string[],
  ): Promise<Map<string, EstablishmentBillingContextDto>>;

  abstract applyBillingEligibility(
    inputs: ApplyBillingEligibilityInput[],
  ): Promise<number>;

  abstract findSemanticSourceById(
    establishmentId: string,
  ): Promise<EstablishmentSemanticSource | null>;
}

@Injectable()
export class EstablishmentsFacadeImpl extends EstablishmentsFacade {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly taxonomyRepository: TaxonomyRepository,
  ) {
    super();
  }

  resolveForOwner(
    input: EstablishmentScopedInput,
  ): Promise<ResolveEstablishmentForTenantResult> {
    return resolveEstablishmentForTenant(this.establishmentRepository, input);
  }

  async findRegistrationContextById(
    establishmentId: string,
  ): Promise<EstablishmentRegistrationContextDto | null> {
    const establishment =
      await this.establishmentRepository.findById(establishmentId);

    if (!establishment) {
      return null;
    }

    return {
      establishmentId: establishment.id,
      name: establishment.name,
      cityId: establishment.cityId,
    };
  }

  async findBillingContextsByIds(
    establishmentIds: string[],
  ): Promise<Map<string, EstablishmentBillingContextDto>> {
    const establishments =
      await this.establishmentRepository.findByIds(establishmentIds);
    const contexts = new Map<string, EstablishmentBillingContextDto>();

    for (const establishment of establishments.values()) {
      contexts.set(establishment.id, {
        establishmentId: establishment.id,
        ownerId: establishment.ownerId,
        cityId: establishment.cityId,
        createdAt: establishment.createdAt,
        isActive: establishment.isActive,
        isComplete: establishment.isComplete,
      });
    }

    return contexts;
  }

  async applyBillingEligibility(
    inputs: ApplyBillingEligibilityInput[],
  ): Promise<number> {
    if (inputs.length === 0) {
      return 0;
    }

    return this.establishmentRepository.applyBillingEligibility(
      inputs.map((input) => ({
        establishmentId: input.establishmentId,
        status: input.status,
        eligible: input.eligible,
        eligibleUntil: input.eligibleUntil,
        source: input.source,
      })),
    );
  }

  findSemanticSourceById(
    establishmentId: string,
  ): Promise<EstablishmentSemanticSource | null> {
    return this.taxonomyRepository.findEstablishmentSemanticSource(
      establishmentId,
    );
  }
}
