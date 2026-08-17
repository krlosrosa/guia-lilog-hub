export interface EstablishmentTenantContext {
  ownerId: string;
  cityId: string;
}

export interface EstablishmentScopedInput extends EstablishmentTenantContext {
  establishmentId: string;
}
