import { z } from 'zod';

import {
  CITY_CONTEXT_REQUIRED_REASON,
  CITY_INACTIVE_REASON,
} from '~/common/city-context/city-context-reason-codes';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import type { CityRepository } from '~/modules/cities/domain/city-repository.port';

const CityIdSchema = z.string().uuid();

export type ParseCityContextResult =
  | { success: true; cityId: string }
  | {
      success: false;
      reason:
        | typeof CITY_CONTEXT_REQUIRED_REASON
        | typeof CITY_NOT_FOUND_REASON
        | typeof CITY_INACTIVE_REASON;
    };

export function parseCityContextHeader(
  headerValue: string | string[] | undefined,
): ParseCityContextResult | { success: false; reason: typeof CITY_CONTEXT_REQUIRED_REASON } {
  const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue;

  if (!raw?.trim()) {
    return { success: false, reason: CITY_CONTEXT_REQUIRED_REASON };
  }

  const parsed = CityIdSchema.safeParse(raw.trim());

  if (!parsed.success) {
    return { success: false, reason: CITY_CONTEXT_REQUIRED_REASON };
  }

  return { success: true, cityId: parsed.data };
}

export async function resolveCityContext(
  cityRepository: CityRepository,
  headerValue: string | string[] | undefined,
): Promise<ParseCityContextResult> {
  const parsed = parseCityContextHeader(headerValue);

  if (!parsed.success) {
    return parsed;
  }

  const city = await cityRepository.findById(parsed.cityId);

  if (!city) {
    return { success: false, reason: CITY_NOT_FOUND_REASON };
  }

  if (!city.isActive) {
    return { success: false, reason: CITY_INACTIVE_REASON };
  }

  return { success: true, cityId: parsed.cityId };
}
