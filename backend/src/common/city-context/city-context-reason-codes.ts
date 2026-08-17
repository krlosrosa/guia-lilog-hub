export const CITY_CONTEXT_REQUIRED_REASON = 'CITY_CONTEXT_REQUIRED' as const;
export const CITY_INACTIVE_REASON = 'CITY_INACTIVE' as const;

export type CityContextFailureReason =
  | typeof CITY_CONTEXT_REQUIRED_REASON
  | typeof CITY_INACTIVE_REASON;
