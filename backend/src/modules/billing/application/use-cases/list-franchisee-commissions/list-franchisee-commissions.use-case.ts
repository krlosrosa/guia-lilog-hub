import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  buildPaginatedResult,
  calculateSkip,
  normalizePagination,
} from '~/common/pagination/pagination';
import { resolveFranchiseeScope } from '~/modules/billing/application/helpers/resolve-franchisee-scope';
import { FranchiseeCommissionQueryService } from '~/modules/billing/application/services/franchisee-commission-query.service';
import type {
  PaginatedFranchiseeCommissionsResult,
} from '~/modules/billing/domain/franchisee-commission.types';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import {
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_SCOPE_FORBIDDEN_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

export interface ListFranchiseeCommissionsInput {
  userId: string;
  page?: number;
  limit?: number;
  dateFrom?: string;
  dateTo?: string;
  establishmentId?: string;
  billingType?: BillingType;
}

export type ListFranchiseeCommissionsOutput =
  | { success: true; result: PaginatedFranchiseeCommissionsResult }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON }
  | { success: false; reason: typeof FRANCHISEE_SCOPE_FORBIDDEN_REASON };

@Injectable()
export class ListFranchiseeCommissionsUseCase extends AbstractUseCase<
  ListFranchiseeCommissionsInput,
  ListFranchiseeCommissionsOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly franchiseeCommissionQueryService: FranchiseeCommissionQueryService,
  ) {
    super();
  }

  async execute(
    input: ListFranchiseeCommissionsInput,
  ): Promise<ListFranchiseeCommissionsOutput> {
    const scope = await resolveFranchiseeScope(
      this.franchiseeRepository,
      this.establishmentRepository,
      input,
    );

    if (!scope.success) {
      return scope;
    }

    const { page, limit } = normalizePagination(input.page, input.limit);

    const items = await this.franchiseeCommissionQueryService.list({
      franchiseeId: scope.franchiseeId,
      cityIds: scope.cityIds,
      walletId: scope.walletId,
      dateFrom: input.dateFrom,
      dateTo: input.dateTo,
      establishmentId: input.establishmentId,
      billingType: input.billingType,
    });

    const total = items.length;
    const skip = calculateSkip(page, limit);
    const pageItems = items.slice(skip, skip + limit);

    return {
      success: true,
      result: buildPaginatedResult(pageItems, total, page, limit),
    };
  }
}
