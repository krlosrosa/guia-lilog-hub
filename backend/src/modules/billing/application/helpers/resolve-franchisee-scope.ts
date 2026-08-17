import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import {
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_SCOPE_FORBIDDEN_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

export interface FranchiseeScopedInput {
  userId: string;
  establishmentId?: string;
}

export type ResolveFranchiseeScopeResult =
  | { success: true; franchiseeId: string; cityIds: string[]; walletId: string | null }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON }
  | { success: false; reason: typeof FRANCHISEE_SCOPE_FORBIDDEN_REASON };

export async function resolveFranchiseeScope(
  franchiseeRepository: FranchiseeRepository,
  establishmentRepository: EstablishmentRepository,
  input: FranchiseeScopedInput,
): Promise<ResolveFranchiseeScopeResult> {
  const franchisee = await franchiseeRepository.findByUserId(input.userId);

  if (!franchisee) {
    return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
  }

  const cities = await franchiseeRepository.listCitiesByFranchiseeId(
    franchisee.id,
  );
  const cityIds = cities.map((city) => city.cityId);

  if (input.establishmentId) {
    const establishment = await establishmentRepository.findById(
      input.establishmentId,
    );

    if (!establishment || !cityIds.includes(establishment.cityId)) {
      return { success: false, reason: FRANCHISEE_SCOPE_FORBIDDEN_REASON };
    }
  }

  return {
    success: true,
    franchiseeId: franchisee.id,
    cityIds,
    walletId: franchisee.asaasWalletId?.toString() ?? null,
  };
}
