import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { normalizePagination } from '~/common/pagination/pagination';
import { BillingFacade } from '~/modules/billing/application/facades/billing.facade';
import { resolveFranchiseeScope } from '~/modules/billing/application/helpers/resolve-franchisee-scope';
import { FranchiseeClientQueryRepository } from '~/modules/billing/domain/franchisee-client-query.port';
import type { PaginatedFranchiseeClientsResult } from '~/modules/billing/domain/franchisee-client.types';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import {
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_SCOPE_FORBIDDEN_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

export interface ListFranchiseeClientsInput {
  userId: string;
  page?: number;
  limit?: number;
  establishmentId?: string;
}

export type ListFranchiseeClientsOutput =
  | { success: true; result: PaginatedFranchiseeClientsResult }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON }
  | { success: false; reason: typeof FRANCHISEE_SCOPE_FORBIDDEN_REASON };

@Injectable()
export class ListFranchiseeClientsUseCase extends AbstractUseCase<
  ListFranchiseeClientsInput,
  ListFranchiseeClientsOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly franchiseeClientQueryRepository: FranchiseeClientQueryRepository,
    private readonly billingFacade: BillingFacade,
  ) {
    super();
  }

  async execute(
    input: ListFranchiseeClientsInput,
  ): Promise<ListFranchiseeClientsOutput> {
    const scope = await resolveFranchiseeScope(
      this.franchiseeRepository,
      this.establishmentRepository,
      input,
    );

    if (!scope.success) {
      return scope;
    }

    const { page, limit } = normalizePagination(input.page, input.limit);

    const result = await this.franchiseeClientQueryRepository.listByCities({
      cityIds: scope.cityIds,
      page,
      limit,
      establishmentId: input.establishmentId,
    });

    const establishmentIds = result.data.map((item) => item.establishmentId);
    const billingStatusMap =
      await this.billingFacade.getBillingStatus(establishmentIds);

    return {
      success: true,
      result: {
        ...result,
        data: result.data.map((item) => {
          const billingStatus = billingStatusMap.get(item.establishmentId);

          return {
            ...item,
            billingStatus: billingStatus?.status ?? 'TRIAL',
          };
        }),
      },
    };
  }
}
