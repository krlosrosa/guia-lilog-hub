export abstract class CityScopePort {
  abstract listAuthorizedCityIds(
    actor: DiscoveryActor,
  ): Promise<string[] | 'ALL'>;

  abstract canAccessCity(
    actor: DiscoveryActor,
    cityId: string,
  ): Promise<boolean>;
}

export type DiscoveryActor = {
  userId: string;
  role: 'SUPER_ADMIN' | 'FRANCHISEE';
};
