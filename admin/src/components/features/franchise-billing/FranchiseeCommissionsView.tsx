'use client';

import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Building2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import {
  getFranchiseeCommissionsSummary,
  linkFranchiseeWallet,
  listFranchiseeClients,
  listFranchiseeCommissions,
} from '~/actions/franchisee-billing.actions';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { AsaasWalletBadge } from '~/components/ui/AsaasWalletBadge';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { CommissionStatCard } from '~/components/ui/CommissionStatCard';
import { Input } from '~/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import {
  formatBillingTypeLabel,
  formatCommissionDate,
  formatCommissionRateCard,
  formatCommissionStatusLabel,
  formatCommissionSummaryCaption,
  formatMoneyValue,
  formatPeriodLabel,
  formatSortOrderLabel,
  getCurrentMonthDateRange,
  resolveCommissionSortAria,
  sortCommissionRows,
  toggleCommissionSortField,
} from '~/features/franchise-billing/franchisee-billing.helpers';
import type {
  BillingType,
  CommissionSortField,
  CommissionSortState,
  CommissionStatus,
  FranchiseeCommissionsPageData,
  FranchiseeWalletDto,
} from '~/features/franchise-billing/franchisee-billing.types';
import { track } from '~/lib/analytics/track';
import { cn } from '~/lib/utils';

type FranchiseeCommissionsViewProps = FranchiseeCommissionsPageData;

type SortableHeaderProps = {
  label: string;
  field: CommissionSortField;
  sort: CommissionSortState;
  onSort: (field: CommissionSortField) => void;
  className?: string;
};

function SortableHeader({
  label,
  field,
  sort,
  onSort,
  className,
}: SortableHeaderProps) {
  const ariaSort = resolveCommissionSortAria(field, sort);
  const isActive = sort.sortBy === field;

  return (
    <TableHead aria-sort={ariaSort} className={className}>
      <button
        type="button"
        onClick={() => onSort(field)}
        aria-label={`Ordenar por ${label}, ordem ${isActive ? formatSortOrderLabel(sort.sortOrder) : 'nenhuma'}`}
        className="inline-flex min-h-[44px] items-center gap-1 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground"
      >
        {label}
        {isActive ? (
          <span aria-hidden="true">{sort.sortOrder === 'asc' ? '↑' : '↓'}</span>
        ) : null}
      </button>
    </TableHead>
  );
}

function CommissionStatusBadge({ status }: { status: CommissionStatus }) {
  if (status === 'SETTLED') {
    return (
      <Badge variant="success" className="rounded-full px-3 py-1 text-[10px] font-bold">
        {formatCommissionStatusLabel(status)}
      </Badge>
    );
  }

  if (status === 'CONFIRMED') {
    return (
      <Badge
        className="rounded-full border border-[var(--color-warning-default)]/30 bg-[var(--color-warning-surface)] px-3 py-1 text-[10px] font-bold text-[var(--color-warning-foreground)]"
      >
        {formatCommissionStatusLabel(status)}
      </Badge>
    );
  }

  if (status === 'PENDING') {
    return (
      <Badge
        className="rounded-full border-transparent bg-[var(--color-warning-surface)] px-3 py-1 text-[10px] font-bold text-[var(--color-warning-foreground)]"
      >
        {formatCommissionStatusLabel(status)}
      </Badge>
    );
  }

  return (
    <Badge variant="destructive" className="rounded-full px-3 py-1 text-[10px] font-bold">
      {formatCommissionStatusLabel(status)}
    </Badge>
  );
}

export function FranchiseeCommissionsView({
  wallet: initialWallet,
  commissionRate,
  cityLabels,
}: FranchiseeCommissionsViewProps) {
  const queryClient = useQueryClient();
  const defaultRange = getCurrentMonthDateRange();

  const [wallet, setWallet] = useState<FranchiseeWalletDto>(initialWallet);
  const [dateFrom, setDateFrom] = useState(defaultRange.dateFrom);
  const [dateTo, setDateTo] = useState(defaultRange.dateTo);
  const [establishmentId, setEstablishmentId] = useState<string>('ALL');
  const [billingType, setBillingType] = useState<BillingType | 'ALL'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<CommissionSortState>({
    sortBy: 'date',
    sortOrder: 'desc',
  });

  useEffect(() => {
    track('franchisee_commission_viewed', {});
  }, []);

  const clientsQuery = useQuery({
    queryKey: ['franchisee-clients-options'],
    queryFn: () => listFranchiseeClients({ page: 1, limit: 100 }),
  });

  const summaryQuery = useQuery({
    queryKey: [
      'franchisee-commissions-summary',
      dateFrom,
      dateTo,
      establishmentId,
      billingType,
    ],
    queryFn: () =>
      getFranchiseeCommissionsSummary({
        dateFrom,
        dateTo,
        establishmentId: establishmentId === 'ALL' ? undefined : establishmentId,
        billingType: billingType === 'ALL' ? undefined : billingType,
      }),
  });

  const commissionsQuery = useQuery({
    queryKey: [
      'franchisee-commissions',
      page,
      dateFrom,
      dateTo,
      establishmentId,
      billingType,
    ],
    queryFn: () =>
      listFranchiseeCommissions({
        page,
        limit: 20,
        dateFrom,
        dateTo,
        establishmentId: establishmentId === 'ALL' ? undefined : establishmentId,
        billingType: billingType === 'ALL' ? undefined : billingType,
      }),
    placeholderData: keepPreviousData,
  });

  const establishmentOptions = useMemo(
    () => clientsQuery.data?.data ?? [],
    [clientsQuery.data?.data],
  );

  const filteredRows = useMemo(() => {
    const rows = commissionsQuery.data?.data ?? [];
    const normalizedSearch = searchTerm.trim().toLowerCase();

    const searched = normalizedSearch
      ? rows.filter((row) =>
          row.establishmentName.toLowerCase().includes(normalizedSearch),
        )
      : rows;

    return sortCommissionRows(searched, sort);
  }, [commissionsQuery.data?.data, searchTerm, sort]);

  const summary = summaryQuery.data;
  const meta = commissionsQuery.data?.meta;
  const hasLoadError = summaryQuery.isError || commissionsQuery.isError;
  const primaryCityLabel = cityLabels[0] ?? 'sua franquia';

  function handleRetryLoad() {
    void summaryQuery.refetch();
    void commissionsQuery.refetch();
  }

  async function handleLinkWallet(walletId: string) {
    const result = await linkFranchiseeWallet(walletId);

    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    setWallet(result.data);
    await queryClient.invalidateQueries({ queryKey: ['franchisee-commissions'] });
    await queryClient.invalidateQueries({
      queryKey: ['franchisee-commissions-summary'],
    });

    return { ok: true };
  }

  function handleSort(field: CommissionSortField) {
    setSort((current) => toggleCommissionSortField(field, current));
  }

  function applyFilters() {
    setPage(1);
  }

  return (
    <div className="space-y-8" data-testid="franchisee-commissions-view">
      <header className="card-elevated flex flex-col gap-4 rounded-2xl border border-border/80 bg-card p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Badge className="gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              Franquia {primaryCityLabel}
            </Badge>
            <h1 className="text-xl font-bold text-foreground">
              Extrato Financeiro de Comissões
            </h1>
          </div>
          <p className="text-xs text-muted-foreground">
            Acompanhe repasses automáticos de split por transação nas suas cidades.
          </p>
        </div>

        <AsaasWalletBadge walletId={wallet.walletId} onLinkWallet={handleLinkWallet} />
      </header>

      {!wallet.walletId ? (
        <div
          role="status"
          className="rounded-2xl border border-[var(--color-warning-default)]/30 bg-[color-mix(in_srgb,var(--color-warning-surface)_35%,transparent)] px-5 py-4 text-sm text-[var(--color-warning-foreground)]"
        >
          <strong className="font-semibold">Repasse indisponível.</strong> Informe o
          walletId da sua subconta Asaas para receber comissões. Enquanto a carteira
          estiver pendente, os pagamentos continuam sendo processados, mas o split não
          será creditado na sua conta.
        </div>
      ) : null}

      {hasLoadError ? (
        <Alert
          variant="destructive"
          data-testid="commissions-load-error"
          className="rounded-2xl border-[var(--color-error-default)]/30 bg-[var(--color-error-surface)] text-[var(--color-error-foreground)] [&>svg]:text-[var(--color-error-default)]"
        >
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Não foi possível carregar</AlertTitle>
          <AlertDescription className="space-y-3 text-[var(--color-error-foreground)]">
            <p>
              Não conseguimos consultar suas comissões no Asaas agora. Os valores abaixo
              não devem ser usados como referência até a atualização concluir.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="min-h-[44px]"
              onClick={handleRetryLoad}
            >
              Tentar novamente
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <CommissionStatCard
          label={`Repasse recebido (${formatPeriodLabel(dateFrom, dateTo)})`}
          value={
            hasLoadError ? '—' : formatMoneyValue(summary?.receivedRevenue ?? 0)
          }
          caption={
            hasLoadError
              ? 'Indisponível'
              : summaryQuery.isLoading
                ? 'Carregando resumo…'
                : summary
                  ? formatCommissionSummaryCaption(summary)
                  : '0 cliente(s) com repasse'
          }
        />
        <CommissionStatCard
          label="Taxa de comissão vigente"
          value={formatCommissionRateCard(commissionRate)}
          caption="Sobre serviços pagos nas suas cidades"
        />
        <CommissionStatCard
          label="Confirmada (a liquidar)"
          value={
            hasLoadError ? '—' : formatMoneyValue(summary?.confirmedRevenue ?? 0)
          }
          caption="Pagamento confirmado; valor ainda não disponível na carteira"
          variant={summary?.confirmedRevenue ? 'default' : 'default'}
        />
      </div>

      <div
        className="card-elevated overflow-hidden rounded-2xl border border-border/80 bg-card"
        data-component="DataTable"
      >
        <div className="flex flex-col gap-4 border-b border-border bg-muted/30 p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-foreground">
                Extrato de repasses de split por transação
              </h2>
              <p className="text-xs text-muted-foreground">
                Cada pagamento confirmado nas suas cidades gera um repasse na carteira.
              </p>
            </div>
            <Link
              href="/clientes"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-primary/10 px-3.5 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/15"
            >
              Ver clientes da franquia
            </Link>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            <div className="space-y-1">
              <label htmlFor="commission-date-from" className="text-xs text-muted-foreground">
                De
              </label>
              <Input
                id="commission-date-from"
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="commission-date-to" className="text-xs text-muted-foreground">
                Até
              </label>
              <Input
                id="commission-date-to"
                type="date"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="commission-establishment" className="text-xs text-muted-foreground">
                Estabelecimento
              </label>
              <Select value={establishmentId} onValueChange={setEstablishmentId}>
                <SelectTrigger id="commission-establishment" className="min-h-[44px]">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos os estabelecimentos</SelectItem>
                  {establishmentOptions.map((client) => (
                    <SelectItem
                      key={client.establishmentId}
                      value={client.establishmentId}
                    >
                      {client.establishmentName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="commission-billing-type" className="text-xs text-muted-foreground">
                Tipo
              </label>
              <Select
                value={billingType}
                onValueChange={(value) =>
                  setBillingType(value as BillingType | 'ALL')
                }
              >
                <SelectTrigger id="commission-billing-type" className="min-h-[44px]">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos os tipos</SelectItem>
                  <SelectItem value="CREDIT_CARD">Cartão</SelectItem>
                  <SelectItem value="PIX">Pix</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="commission-search" className="text-xs text-muted-foreground">
                Buscar cliente
              </label>
              <div className="flex gap-2">
                <Input
                  id="commission-search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Nome do estabelecimento"
                  className="min-h-[44px]"
                />
                <Button
                  type="button"
                  className="min-h-[44px] shrink-0"
                  onClick={applyFilters}
                >
                  Filtrar
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table className="min-w-[960px]">
            <TableCaption className="sr-only">
              Extrato de comissões do franqueado com repasses de split
            </TableCaption>
            <TableHeader>
              <TableRow className="border-border bg-muted/40 hover:bg-muted/40">
                <SortableHeader
                  label="Data / Hora"
                  field="date"
                  sort={sort}
                  onSort={handleSort}
                  className="px-4 py-3"
                />
                <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Referência
                </TableHead>
                <SortableHeader
                  label="Estabelecimento"
                  field="establishmentName"
                  sort={sort}
                  onSort={handleSort}
                  className="px-4 py-3"
                />
                <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Tipo cobrança
                </TableHead>
                <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Split (%)
                </TableHead>
                <SortableHeader
                  label="Sua comissão"
                  field="commissionAmount"
                  sort={sort}
                  onSort={handleSort}
                  className="px-4 py-3"
                />
                <SortableHeader
                  label="Status repasse"
                  field="status"
                  sort={sort}
                  onSort={handleSort}
                  className="px-4 py-3 text-right"
                />
              </TableRow>
            </TableHeader>
            <TableBody>
              {hasLoadError ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="px-4 py-16 text-center">
                    <p className="text-sm font-semibold text-foreground">
                      Extrato indisponível
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Use &quot;Tentar novamente&quot; acima quando a consulta ao Asaas
                      for restabelecida.
                    </p>
                  </TableCell>
                </TableRow>
              ) : commissionsQuery.isLoading && filteredRows.length === 0 ? (
                <TableRow
                  className="hover:bg-transparent"
                  data-testid="commissions-loading"
                >
                  <TableCell colSpan={7} className="px-4 py-16 text-center">
                    <Loader2
                      className="mx-auto h-6 w-6 animate-spin text-muted-foreground"
                      aria-hidden="true"
                    />
                    <p className="mt-3 text-sm text-muted-foreground">
                      Carregando extrato…
                    </p>
                  </TableCell>
                </TableRow>
              ) : filteredRows.length === 0 ? (
                <TableRow
                  className="hover:bg-transparent"
                  data-testid="commissions-empty-state"
                >
                  <TableCell colSpan={7} className="px-4 py-16 text-center">
                    <p className="text-sm font-semibold text-foreground">
                      Nenhuma comissão recebida no período
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Ajuste os filtros ou aguarde novos pagamentos confirmados nas suas
                      cidades.
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredRows.map((row) => {
                  const isZeroCommission = row.commissionAmount <= 0;

                  return (
                    <TableRow
                      key={row.id}
                      className={cn(
                        'text-xs transition-colors hover:bg-muted/30',
                        isZeroCommission &&
                          'bg-[color-mix(in_srgb,var(--color-error-surface)_15%,transparent)]',
                      )}
                    >
                      <TableCell className="px-4 py-3.5 font-medium text-foreground">
                        {formatCommissionDate(row.date)}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 font-mono text-[11px] text-muted-foreground">
                        {row.id.slice(0, 8)}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 font-bold text-foreground">
                        {row.establishmentName}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-muted-foreground">
                        {formatBillingTypeLabel(row.billingType)}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-muted-foreground">
                        {formatCommissionRateCard(row.rate)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-3.5 font-extrabold',
                          isZeroCommission
                            ? 'text-muted-foreground'
                            : 'text-[var(--color-success-default)]',
                        )}
                      >
                        {isZeroCommission ? formatMoneyValue(0) : `+ ${formatMoneyValue(row.commissionAmount)}`}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-right">
                        <CommissionStatusBadge status={row.status} />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex flex-col gap-3 border-t border-border px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>
            {hasLoadError
              ? 'Lançamentos indisponíveis no momento'
              : `Exibindo ${filteredRows.length} de ${meta?.total ?? 0} lançamentos`}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="min-h-[44px]"
              disabled={!meta || meta.page <= 1 || commissionsQuery.isFetching}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Anterior
            </Button>
            <span className="min-w-[2rem] text-center font-bold text-foreground">
              {meta?.page ?? 1}
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="min-h-[44px]"
              disabled={
                !meta ||
                meta.page >= meta.totalPages ||
                commissionsQuery.isFetching
              }
              onClick={() => setPage((current) => current + 1)}
            >
              Próximo
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
