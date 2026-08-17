import { CINEMA_CITY_SCOPE_FORBIDDEN_REASON } from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';

export type CinemaCityAccessDenied = {
  success: false;
  reason: typeof CINEMA_CITY_SCOPE_FORBIDDEN_REASON;
};

export async function assertCinemaCityAccess(
  cityScopePort: CityScopePort,
  actor: DiscoveryActor,
  cityId: string,
): Promise<CinemaCityAccessDenied | null> {
  const allowed = await cityScopePort.canAccessCity(actor, cityId);

  if (!allowed) {
    return { success: false, reason: CINEMA_CITY_SCOPE_FORBIDDEN_REASON };
  }

  return null;
}
