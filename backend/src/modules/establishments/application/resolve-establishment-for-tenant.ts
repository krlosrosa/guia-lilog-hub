import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import type { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import type { Establishment } from '~/modules/establishments/domain/establishment.entity';

import type { EstablishmentScopedInput } from './establishment-tenant.types';

export type ResolveEstablishmentForTenantResult =
  | { success: true; establishment: Establishment }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON };

export async function resolveEstablishmentForTenant(
  repository: EstablishmentRepository,
  input: EstablishmentScopedInput,
): Promise<ResolveEstablishmentForTenantResult> {
  const establishment = await repository.findById(input.establishmentId);

  if (!establishment) {
    return { success: false, reason: ESTABLISHMENT_NOT_FOUND_REASON };
  }

  if (establishment.ownerId !== input.ownerId) {
    return { success: false, reason: ESTABLISHMENT_FORBIDDEN_REASON };
  }

  if (establishment.cityId !== input.cityId) {
    return { success: false, reason: ESTABLISHMENT_FORBIDDEN_REASON };
  }

  return { success: true, establishment };
}
