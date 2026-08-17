import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import type { IFranchiseeDto } from '~/modules/franchisees/domain/franchisee.entity';

export interface UpdateFranchiseeInput {
  id: string;
  name: string;
  phone: string;
  commissionRate: number;
}

export type UpdateFranchiseeOutput =
  | { success: true; franchisee: IFranchiseeDto }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON };

@Injectable()
export class UpdateFranchiseeUseCase extends AbstractUseCase<
  UpdateFranchiseeInput,
  UpdateFranchiseeOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly splitSyncJobEnqueuer: SplitSyncJobEnqueuer,
  ) {
    super();
  }

  async execute(input: UpdateFranchiseeInput): Promise<UpdateFranchiseeOutput> {
    const existing = await this.franchiseeRepository.findById(input.id);

    if (!existing) {
      return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
    }

    existing.updateDetails({
      name: input.name,
      phone: input.phone,
      commissionRate: input.commissionRate,
    });

    await this.franchiseeRepository.save(existing);

    const cities = await this.franchiseeRepository.listCitiesByFranchiseeId(
      input.id,
    );
    await this.splitSyncJobEnqueuer.enqueueForCities(
      cities.map((city) => city.cityId),
    );

    return { success: true, franchisee: existing.toDto() };
  }
}
