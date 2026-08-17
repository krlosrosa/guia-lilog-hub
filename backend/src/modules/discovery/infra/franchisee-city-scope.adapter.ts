import { Injectable } from '@nestjs/common';

import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

@Injectable()
export class FranchiseeCityScopeAdapter extends CityScopePort {
  constructor(private readonly franchiseeRepository: FranchiseeRepository) {
    super();
  }

  async listAuthorizedCityIds(
    actor: DiscoveryActor,
  ): Promise<string[] | 'ALL'> {
    if (actor.role === 'SUPER_ADMIN') {
      return 'ALL';
    }

    if (actor.role === 'FRANCHISEE') {
      const franchisee = await this.franchiseeRepository.findByUserId(
        actor.userId,
      );

      if (!franchisee) {
        return [];
      }

      const cities = await this.franchiseeRepository.listCitiesByFranchiseeId(
        franchisee.id,
      );

      return cities.map((city) => city.cityId);
    }

    return [];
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
}
