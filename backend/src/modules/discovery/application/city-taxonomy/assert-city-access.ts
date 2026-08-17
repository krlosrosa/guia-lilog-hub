import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import { DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON } from '~/modules/discovery/domain/discovery-reason-codes';

export type CityAccessDenied = {
  success: false;
  reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON;
};

export async function assertCityAccess(
  cityScopePort: CityScopePort,
  actor: DiscoveryActor,
  cityId: string,
): Promise<CityAccessDenied | null> {
  const allowed = await cityScopePort.canAccessCity(actor, cityId);

  if (!allowed) {
    return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
  }

  return null;
}
