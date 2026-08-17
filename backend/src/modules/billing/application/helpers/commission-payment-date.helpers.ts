import type {
  AsaasPaymentListItem,
  AsaasPaymentStatus,
} from '~/modules/billing/application/gateways/providers/asaas.types';

/**
 * Data efetiva da comissão para filtros e exibição.
 * RECEIVED costuma preencher paymentDate; CONFIRMED (cartão) muitas vezes só confirmedDate.
 */
export function resolveCommissionEventDate(
  payment: Pick<
    AsaasPaymentListItem,
    'paymentDate' | 'confirmedDate' | 'clientPaymentDate'
  >,
): string | null {
  if (payment.paymentDate) {
    return payment.paymentDate;
  }

  if (payment.confirmedDate) {
    return payment.confirmedDate;
  }

  if (payment.clientPaymentDate) {
    return payment.clientPaymentDate;
  }

  return null;
}

export function isDateInInclusiveRange(
  date: string,
  dateFrom: string,
  dateTo: string,
): boolean {
  return date >= dateFrom && date <= dateTo;
}

function paymentStatusPriority(status: AsaasPaymentStatus): number {
  switch (status) {
    case 'RECEIVED':
      return 3;
    case 'CONFIRMED':
      return 2;
    case 'PENDING':
      return 1;
    default:
      return 0;
  }
}

function mergePaymentRecord(
  existing: AsaasPaymentListItem,
  incoming: AsaasPaymentListItem,
): AsaasPaymentListItem {
  const preferred =
    paymentStatusPriority(incoming.status) >=
    paymentStatusPriority(existing.status)
      ? incoming
      : existing;

  return {
    ...existing,
    ...incoming,
    status: preferred.status,
  };
}

export function mergePaymentsById(
  ...groups: AsaasPaymentListItem[][]
): AsaasPaymentListItem[] {
  const byId = new Map<string, AsaasPaymentListItem>();

  for (const group of groups) {
    for (const payment of group) {
      const existing = byId.get(payment.id);

      if (!existing) {
        byId.set(payment.id, payment);
        continue;
      }

      byId.set(payment.id, mergePaymentRecord(existing, payment));
    }
  }

  return [...byId.values()];
}

export function commissionEventDateToIso(eventDate: string): string {
  return new Date(`${eventDate}T12:00:00.000Z`).toISOString();
}
