import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';

export class InMemoryCityScopePort extends CityScopePort {
  private readonly authorizedCityIds = new Map<string, string[] | 'ALL'>();

  authorize(actor: DiscoveryActor, cityIds: string[] | 'ALL'): void {
    this.authorizedCityIds.set(this.actorKey(actor), cityIds);
  }

  async listAuthorizedCityIds(
    actor: DiscoveryActor,
  ): Promise<string[] | 'ALL'> {
    return this.authorizedCityIds.get(this.actorKey(actor)) ?? [];
  }

  async canAccessCity(
    actor: DiscoveryActor,
    cityId: string,
  ): Promise<boolean> {
    const authorized = await this.listAuthorizedCityIds(actor);

    if (authorized === 'ALL') {
      return true;
    }

    return authorized.includes(cityId);
  }

  private actorKey(actor: DiscoveryActor): string {
    return `${actor.role}:${actor.userId}`;
  }
}
