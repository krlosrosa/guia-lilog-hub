import type { commissions } from '~/core/database/schema/commissions.schema';
import { Commission } from '~/modules/billing/domain/commission.entity';

type CommissionRow = typeof commissions.$inferSelect;

export function commissionToEntity(row: CommissionRow): Commission {
  return new Commission({
    id: row.id,
    invoiceId: row.invoiceId,
    franchiseeId: row.franchiseeId,
    establishmentId: row.establishmentId,
    cityId: row.cityId,
    rate: Number(row.rate),
    baseAmountCents: decimalToCents(row.baseAmount),
    amountCents: decimalToCents(row.amount),
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export function commissionToRow(commission: Commission): {
  id: string;
  invoiceId: string;
  franchiseeId: string;
  establishmentId: string;
  cityId: string;
  rate: string;
  baseAmount: string;
  amount: string;
  status: Commission['status'];
  createdAt: Date;
  updatedAt: Date;
} {
  return {
    id: commission.id,
    invoiceId: commission.invoiceId,
    franchiseeId: commission.franchiseeId,
    establishmentId: commission.establishmentId,
    cityId: commission.cityId,
    rate: commission.rate.toFixed(2),
    baseAmount: commission.baseAmount.toString(),
    amount: commission.amount.toString(),
    status: commission.status,
    createdAt: commission.createdAt,
    updatedAt: commission.updatedAt,
  };
}

function decimalToCents(value: string): number {
  return Math.round(Number(value) * 100);
}
