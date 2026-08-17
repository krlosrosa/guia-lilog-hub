import { formatBrl, formatCommissionRate } from '~/features/admin-billing/billing-formatters';
import { formatBrazilianPhone } from '~/features/franchisees/franchisee.types';
import type {
  BillingDisplayStatus,
  BillingType,
  ClientSortField,
  ClientSortState,
  ClientStatusFilter,
  CommissionSortField,
  CommissionSortState,
  CommissionStatus,
  FranchiseeClientListItemDto,
  FranchiseeCommissionListItemDto,
  FranchiseeCommissionsSummaryDto,
} from '~/features/franchise-billing/franchisee-billing.types';
import type { ClientPaymentStatusAnalytics } from '~/lib/analytics/events';

export function formatCommissionDate(isoDate: string): string {
  const date = new Date(isoDate);
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatBillingTypeLabel(billingType: BillingType): string {
  if (billingType === 'PIX') {
    return 'Pix';
  }
  return 'Cartão';
}

export function formatCommissionStatusLabel(status: CommissionStatus): string {
  switch (status) {
    case 'SETTLED':
      return 'Recebida na carteira';
    case 'CONFIRMED':
      return 'Confirmada (aguardando liquidação)';
    case 'PENDING':
      return 'Repasse pendente';
    case 'REVERSED':
      return 'Estornado';
    default:
      return status;
  }
}

export function normalizeFranchiseeCommissionsSummary(
  summary: Partial<FranchiseeCommissionsSummaryDto> &
    Pick<FranchiseeCommissionsSummaryDto, 'payingClientsCount'>,
): FranchiseeCommissionsSummaryDto {
  const commissionedRevenue = summary.commissionedRevenue ?? 0;
  const receivedRevenue =
    summary.receivedRevenue ?? commissionedRevenue - (summary.confirmedRevenue ?? 0);
  const confirmedRevenue = summary.confirmedRevenue ?? 0;

  return {
    commissionedRevenue,
    receivedRevenue: Math.max(0, receivedRevenue),
    confirmedRevenue,
    payingClientsCount: summary.payingClientsCount,
  };
}

export function formatCommissionSummaryCaption(summary: {
  receivedRevenue: number;
  confirmedRevenue: number;
  payingClientsCount: number;
}): string {
  const receivedRevenue = summary.receivedRevenue ?? 0;
  const confirmedRevenue = summary.confirmedRevenue ?? 0;
  const parts = [
    `${summary.payingClientsCount} cliente(s) com repasse`,
    `${formatMoneyValue(receivedRevenue)} recebida`,
  ];

  if (confirmedRevenue > 0) {
    parts.push(`${formatMoneyValue(confirmedRevenue)} confirmada`);
  }

  return parts.join(' · ');
}

export function formatClientBillingStatusLabel(
  status: BillingDisplayStatus,
): string {
  switch (status) {
    case 'TRIAL':
      return 'Trial';
    case 'AWAITING_PRICING':
      return 'Aguardando preço';
    case 'ACTIVE':
      return 'Adimplente';
    case 'GRACE':
      return 'Em carência';
    case 'SUSPENDED':
      return 'Suspenso';
    case 'CANCELED':
      return 'Cancelado';
    default:
      return status;
  }
}

export function isClientAttentionStatus(status: BillingDisplayStatus): boolean {
  return status === 'GRACE' || status === 'SUSPENDED';
}

export function isClientTrialStatus(status: BillingDisplayStatus): boolean {
  return status === 'TRIAL' || status === 'AWAITING_PRICING';
}

export function clientStatusFilterMatches(
  client: FranchiseeClientListItemDto,
  filter: ClientStatusFilter,
): boolean {
  if (filter === 'ALL') {
    return true;
  }

  if (filter === 'TRIAL') {
    return isClientTrialStatus(client.billingStatus);
  }

  if (filter === 'GRACE') {
    return client.billingStatus === 'GRACE';
  }

  if (filter === 'ACTIVE') {
    return client.billingStatus === 'ACTIVE';
  }

  return client.billingStatus === filter;
}

export function toAnalyticsClientPaymentStatus(
  status: BillingDisplayStatus,
): ClientPaymentStatusAnalytics {
  if (status === 'TRIAL' || status === 'AWAITING_PRICING') {
    return 'trial';
  }
  if (status === 'GRACE') {
    return 'grace';
  }
  if (status === 'SUSPENDED') {
    return 'suspended';
  }
  return 'active';
}

export function buildClientPlanLabel(client: FranchiseeClientListItemDto): string {
  if (client.contractedModules.length === 0) {
    return 'Mensalidade base';
  }

  return client.contractedModules.map((module) => module.name).join(' + ');
}

export function formatOwnerContact(
  ownerName: string,
  ownerPhone: string | null,
): string {
  if (!ownerPhone) {
    return ownerName;
  }

  return `${ownerName} · ${formatBrazilianPhone(ownerPhone)}`;
}

export function buildWhatsAppUrl(
  phone: string | null,
  ownerName: string,
  establishmentName: string,
  franchiseeFirstCityLabel: string,
): string | null {
  const digits = phone?.replace(/\D/g, '') ?? '';
  if (digits.length < 10) {
    return null;
  }

  const normalizedPhone = digits.startsWith('55') ? digits : `55${digits}`;
  const message = `Olá ${ownerName}, tudo bem? Sou da Franquia Guia Comercial ${franchiseeFirstCityLabel}. Estou entrando em contato para te auxiliar com a assinatura do ${establishmentName}.`;
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

export function estimateBilledVolume(
  commissionedRevenue: number,
  commissionRate: number,
): number {
  if (commissionRate <= 0 || commissionedRevenue <= 0) {
    return 0;
  }

  return commissionedRevenue / (commissionRate / 100);
}

export function getCurrentMonthDateRange(): { dateFrom: string; dateTo: string } {
  const now = new Date();
  const dateFrom = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const dateTo = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );

  return {
    dateFrom: dateFrom.toISOString().slice(0, 10),
    dateTo: dateTo.toISOString().slice(0, 10),
  };
}

export function formatPeriodLabel(dateFrom: string, dateTo: string): string {
  const from = new Date(`${dateFrom}T12:00:00.000Z`);
  const to = new Date(`${dateTo}T12:00:00.000Z`);
  const formatter = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  });

  if (dateFrom === dateTo) {
    return formatter.format(from);
  }

  return `${formatter.format(from)} – ${formatter.format(to)}`;
}

export function formatSortOrderLabel(order: 'asc' | 'desc'): string {
  return order === 'asc' ? 'crescente' : 'decrescente';
}

export function resolveCommissionSortAria(
  field: CommissionSortField,
  sort: CommissionSortState,
): 'ascending' | 'descending' | 'none' {
  if (sort.sortBy !== field) {
    return 'none';
  }

  return sort.sortOrder === 'asc' ? 'ascending' : 'descending';
}

export function resolveClientSortAria(
  field: ClientSortField,
  sort: ClientSortState,
): 'ascending' | 'descending' | 'none' {
  if (sort.sortBy !== field) {
    return 'none';
  }

  return sort.sortOrder === 'asc' ? 'ascending' : 'descending';
}

export function toggleCommissionSortField(
  field: CommissionSortField,
  current: CommissionSortState,
): CommissionSortState {
  if (current.sortBy === field) {
    return {
      sortBy: field,
      sortOrder: current.sortOrder === 'asc' ? 'desc' : 'asc',
    };
  }

  return { sortBy: field, sortOrder: 'desc' };
}

export function toggleClientSortField(
  field: ClientSortField,
  current: ClientSortState,
): ClientSortState {
  if (current.sortBy === field) {
    return {
      sortBy: field,
      sortOrder: current.sortOrder === 'asc' ? 'desc' : 'asc',
    };
  }

  return { sortBy: field, sortOrder: 'asc' };
}

export function sortCommissionRows(
  rows: FranchiseeCommissionListItemDto[],
  sort: CommissionSortState,
): FranchiseeCommissionListItemDto[] {
  const sorted = [...rows];

  sorted.sort((left, right) => {
    let comparison = 0;

    switch (sort.sortBy) {
      case 'date':
        comparison = new Date(left.date).getTime() - new Date(right.date).getTime();
        break;
      case 'establishmentName':
        comparison = left.establishmentName.localeCompare(right.establishmentName, 'pt-BR');
        break;
      case 'transactionAmount':
        comparison = left.transactionAmount - right.transactionAmount;
        break;
      case 'commissionAmount':
        comparison = left.commissionAmount - right.commissionAmount;
        break;
      case 'status':
        comparison = left.status.localeCompare(right.status, 'pt-BR');
        break;
      default:
        comparison = 0;
    }

    return sort.sortOrder === 'asc' ? comparison : -comparison;
  });

  return sorted;
}

export function sortClientRows(
  rows: FranchiseeClientListItemDto[],
  sort: ClientSortState,
): FranchiseeClientListItemDto[] {
  const sorted = [...rows];

  sorted.sort((left, right) => {
    let comparison = 0;

    switch (sort.sortBy) {
      case 'establishmentName':
        comparison = left.establishmentName.localeCompare(
          right.establishmentName,
          'pt-BR',
        );
        break;
      case 'ownerName':
        comparison = left.ownerName.localeCompare(right.ownerName, 'pt-BR');
        break;
      case 'billingStatus':
        comparison = left.billingStatus.localeCompare(right.billingStatus, 'pt-BR');
        break;
      default:
        comparison = 0;
    }

    return sort.sortOrder === 'asc' ? comparison : -comparison;
  });

  return sorted;
}

export function summarizeClientStatuses(
  clients: FranchiseeClientListItemDto[],
): {
  total: number;
  active: number;
  trial: number;
  grace: number;
} {
  return clients.reduce(
    (accumulator, client) => {
      accumulator.total += 1;

      if (client.billingStatus === 'ACTIVE') {
        accumulator.active += 1;
      }

      if (isClientTrialStatus(client.billingStatus)) {
        accumulator.trial += 1;
      }

      if (client.billingStatus === 'GRACE') {
        accumulator.grace += 1;
      }

      return accumulator;
    },
    { total: 0, active: 0, trial: 0, grace: 0 },
  );
}

export function formatWalletIdPreview(walletId: string): string {
  if (walletId.length <= 16) {
    return walletId;
  }

  return `${walletId.slice(0, 8)}…${walletId.slice(-4)}`;
}

export function formatCommissionRateCard(rate: number): string {
  return formatCommissionRate(rate);
}

export function formatMoneyValue(value: number): string {
  return formatBrl(value);
}
