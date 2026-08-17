export type EstablishmentOwnerMeDto = {
  name: string;
  email: string;
  phone: string | null;
  profileComplete: boolean;
};

export const ESTABLISHMENT_OWNER_NOT_FOUND_REASON =
  'ESTABLISHMENT_OWNER_NOT_FOUND' as const;
