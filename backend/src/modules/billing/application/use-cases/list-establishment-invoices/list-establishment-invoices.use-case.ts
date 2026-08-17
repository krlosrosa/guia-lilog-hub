import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { normalizePagination } from '~/common/pagination/pagination';
import { InvoiceRepository } from '~/modules/billing/domain/invoice-repository.port';
import type {
  InvoiceSortField,
  InvoiceSortOrder,
  InvoiceStatusFilter,
  PaginatedEstablishmentInvoicesResult,
} from '~/modules/billing/domain/invoice.types';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';

export interface ListEstablishmentInvoicesInput extends EstablishmentScopedInput {
  page?: number;
  limit?: number;
  status?: InvoiceStatusFilter;
  dueDateFrom?: string;
  dueDateTo?: string;
  sortBy?: InvoiceSortField;
  sortOrder?: InvoiceSortOrder;
}

export type ListEstablishmentInvoicesOutput =
  | { success: true; result: PaginatedEstablishmentInvoicesResult }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON };

@Injectable()
export class ListEstablishmentInvoicesUseCase extends AbstractUseCase<
  ListEstablishmentInvoicesInput,
  ListEstablishmentInvoicesOutput
> {
  constructor(
    private readonly establishmentsFacade: EstablishmentsFacade,
    private readonly invoiceRepository: InvoiceRepository,
  ) {
    super();
  }

  async execute(
    input: ListEstablishmentInvoicesInput,
  ): Promise<ListEstablishmentInvoicesOutput> {
    const resolved = await this.establishmentsFacade.resolveForOwner(input);

    if (!resolved.success) {
      return resolved;
    }

    const { page, limit } = normalizePagination(input.page, input.limit);

    const result = await this.invoiceRepository.listByEstablishment({
      establishmentId: resolved.establishment.id,
      page,
      limit,
      status: input.status,
      dueDateFrom: input.dueDateFrom,
      dueDateTo: input.dueDateTo,
      sortBy: input.sortBy,
      sortOrder: input.sortOrder,
    });

    return { success: true, result };
  }
}
