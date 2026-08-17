import type { asaasCustomers } from '~/core/database/schema/asaas-customers.schema';
import type { AsaasCustomerRecord } from '~/modules/billing/domain/asaas-customer-repository.port';

type AsaasCustomerRow = typeof asaasCustomers.$inferSelect;

export function asaasCustomerToRecord(row: AsaasCustomerRow): AsaasCustomerRecord {
  return {
    id: row.id,
    ownerId: row.ownerId,
    asaasCustomerId: row.asaasCustomerId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function asaasCustomerToRow(record: AsaasCustomerRecord): {
  id: string;
  ownerId: string;
  asaasCustomerId: string;
  createdAt: Date;
  updatedAt: Date;
} {
  return {
    id: record.id,
    ownerId: record.ownerId,
    asaasCustomerId: record.asaasCustomerId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}
