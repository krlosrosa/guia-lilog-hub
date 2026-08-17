import { Injectable } from '@nestjs/common';

import {
  FranchiseeRepository,
  type ActiveFranchiseeByCityDto,
  type FranchiseeWalletPendencyDto,
} from '~/modules/franchisees/domain/franchisee-repository.port';

export abstract class FranchiseesFacade {
  abstract findActiveByCity(
    cityId: string,
  ): Promise<ActiveFranchiseeByCityDto | null>;

  abstract listActiveWithoutWallet(): Promise<FranchiseeWalletPendencyDto[]>;
}

@Injectable()
export class FranchiseesFacadeImpl extends FranchiseesFacade {
  constructor(private readonly franchiseeRepository: FranchiseeRepository) {
    super();
  }

  findActiveByCity(cityId: string): Promise<ActiveFranchiseeByCityDto | null> {
    return this.franchiseeRepository.findActiveByCity(cityId);
  }

  listActiveWithoutWallet(): Promise<FranchiseeWalletPendencyDto[]> {
    return this.franchiseeRepository.listActiveWithoutWallet();
  }
}
