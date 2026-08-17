import type { BillingStatusSource } from '~/modules/establishments/domain/establishment.entity';

export interface SyncEstablishmentBillingEligibilityInput {
  establishmentIds: string[];
  source: BillingStatusSource;
}

export interface SyncEstablishmentBillingEligibilityOutput {
  updatedCount: number;
}
