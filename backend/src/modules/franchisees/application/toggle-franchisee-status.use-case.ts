import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_REACTIVATION_CONFLICT_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import type { IFranchiseeDto } from '~/modules/franchisees/domain/franchisee.entity';

export interface ToggleFranchiseeStatusInput {
  id: string;
  isActive: boolean;
}

export type ToggleFranchiseeStatusOutput =
  | { success: true; franchisee: IFranchiseeDto }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON }
  | {
      success: false;
      reason: typeof FRANCHISEE_REACTIVATION_CONFLICT_REASON;
    };

@Injectable()
export class ToggleFranchiseeStatusUseCase extends AbstractUseCase<
  ToggleFranchiseeStatusInput,
  ToggleFranchiseeStatusOutput
> {
  constructor(private readonly franchiseeRepository: FranchiseeRepository) {
    super();
  }

  async execute(
    input: ToggleFranchiseeStatusInput,
  ): Promise<ToggleFranchiseeStatusOutput> {
    const existing = await this.franchiseeRepository.findById(input.id);

    if (!existing) {
      return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
    }

    if (input.isActive) {
      const cities = await this.franchiseeRepository.listCitiesByFranchiseeId(
        existing.id,
      );

      for (const city of cities) {
        const occupied =
          await this.franchiseeRepository.hasActiveFranchiseeOnCity(
            city.cityId,
            existing.id,
          );

        if (occupied) {
          return {
            success: false,
            reason: FRANCHISEE_REACTIVATION_CONFLICT_REASON,
          };
        }
      }
    }

    existing.setActive(input.isActive);

    await this.franchiseeRepository.save(existing);

    return { success: true, franchisee: existing.toDto() };
  }
}
