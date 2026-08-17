import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

export type ResolveMarketingFranchiseeScopeResult =
  | { success: true; franchiseeId: string }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON };

export async function resolveMarketingFranchiseeScope(
  franchiseeRepository: FranchiseeRepository,
  userId: string,
): Promise<ResolveMarketingFranchiseeScopeResult> {
  const franchisee = await franchiseeRepository.findByUserId(userId);

  if (!franchisee) {
    return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
  }

  return { success: true, franchiseeId: franchisee.id };
}

export function assertFranchiseeScope(
  resourceFranchiseeId: string,
  franchiseeId: string,
): boolean {
  return resourceFranchiseeId === franchiseeId;
}
