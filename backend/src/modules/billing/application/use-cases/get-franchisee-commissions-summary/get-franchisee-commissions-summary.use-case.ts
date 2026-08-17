import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { resolveFranchiseeScope } from '~/modules/billing/application/helpers/resolve-franchisee-scope';
import { FranchiseeCommissionQueryService } from '~/modules/billing/application/services/franchisee-commission-query.service';
import type { FranchiseeCommissionsSummaryDto } from '~/modules/billing/domain/franchisee-commission.types';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import {
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_SCOPE_FORBIDDEN_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

export interface GetFranchiseeCommissionsSummaryInput {
  userId: string;
  dateFrom?: string;
  dateTo?: string;
  establishmentId?: string;
  billingType?: BillingType;
}

export type GetFranchiseeCommissionsSummaryOutput =
  | { success: true; summary: FranchiseeCommissionsSummaryDto }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON }
  | { success: false; reason: typeof FRANCHISEE_SCOPE_FORBIDDEN_REASON };

@Injectable()
export class GetFranchiseeCommissionsSummaryUseCase extends AbstractUseCase<
  GetFranchiseeCommissionsSummaryInput,
  GetFranchiseeCommissionsSummaryOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly franchiseeCommissionQueryService: FranchiseeCommissionQueryService,
  ) {
    super();
  }

  async execute(
    input: GetFranchiseeCommissionsSummaryInput,
  ): Promise<GetFranchiseeCommissionsSummaryOutput> {
    const scope = await resolveFranchiseeScope(
      this.franchiseeRepository,
      this.establishmentRepository,
      input,
    );

    if (!scope.success) {
      return scope;
    }

    const items = await this.franchiseeCommissionQueryService.list({
      franchiseeId: scope.franchiseeId,
      cityIds: scope.cityIds,
      walletId: scope.walletId,
      dateFrom: input.dateFrom,
      dateTo: input.dateTo,
      establishmentId: input.establishmentId,
      billingType: input.billingType,
    });

    const summary: FranchiseeCommissionsSummaryDto = {
      commissionedRevenue: items.reduce(
        (total, item) => total + item.commissionAmount,
        0,
      ),
      receivedRevenue: items
        .filter((item) => item.status === 'SETTLED')
        .reduce((total, item) => total + item.commissionAmount, 0),
      confirmedRevenue: items
        .filter((item) => item.status === 'CONFIRMED')
        .reduce((total, item) => total + item.commissionAmount, 0),
      payingClientsCount: new Set(items.map((item) => item.establishmentId))
        .size,
    };

    return { success: true, summary };
  }
}
