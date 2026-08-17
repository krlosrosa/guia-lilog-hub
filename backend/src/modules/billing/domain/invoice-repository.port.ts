import type { Invoice } from '~/modules/billing/domain/invoice.entity';
import type {
  ListEstablishmentInvoicesQuery,
  PaginatedEstablishmentInvoicesResult,
} from '~/modules/billing/domain/invoice.types';

export abstract class InvoiceRepository {
  abstract findById(id: string): Promise<Invoice | null>;

  abstract findByAsaasPaymentId(
    asaasPaymentId: string,
  ): Promise<Invoice | null>;

  abstract listByEstablishment(
    query: ListEstablishmentInvoicesQuery,
  ): Promise<PaginatedEstablishmentInvoicesResult>;

  abstract save(invoice: Invoice): Promise<void>;
}
