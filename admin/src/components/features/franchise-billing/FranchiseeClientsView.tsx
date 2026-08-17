'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Building2, Loader2, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { listFranchiseeClients } from '~/actions/franchisee-billing.actions';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { CommissionStatCard } from '~/components/ui/CommissionStatCard';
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
  buildClientPlanLabel,
  buildWhatsAppUrl,
  clientStatusFilterMatches,
  formatClientBillingStatusLabel,
  formatOwnerContact,
  formatSortOrderLabel,
  isClientAttentionStatus,
  isClientTrialStatus,
  resolveClientSortAria,
  sortClientRows,
  summarizeClientStatuses,
  toAnalyticsClientPaymentStatus,
  toggleClientSortField,
} from '~/features/franchise-billing/franchisee-billing.helpers';
import type {
  BillingDisplayStatus,
  ClientSortField,
  ClientSortState,
  ClientStatusFilter,
  FranchiseeClientsPageData,
} from '~/features/franchise-billing/franchisee-billing.types';
import { track } from '~/lib/analytics/track';
import { cn } from '~/lib/utils';

type FranchiseeClientsViewProps = FranchiseeClientsPageData;

type SortableHeaderProps = {
  label: string;
  field: ClientSortField;
  sort: ClientSortState;
  onSort: (field: ClientSortField) => void;
  className?: string;
};

function SortableHeader({
  label,
  field,
  sort,
  onSort,
  className,
}: SortableHeaderProps) {
  const ariaSort = resolveClientSortAria(field, sort);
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

function ClientStatusBadge({ status }: { status: BillingDisplayStatus }) {
  if (status === 'ACTIVE') {
    return (
      <Badge variant="success" className="rounded-full px-3 py-1 text-[10px] font-bold">
        {formatClientBillingStatusLabel(status)}
      </Badge>
    );
  }

  if (isClientTrialStatus(status)) {
    return (
      <Badge
        className="rounded-full border-transparent bg-[var(--color-warning-surface)] px-3 py-1 text-[10px] font-bold text-[var(--color-warning-foreground)]"
      >
        {formatClientBillingStatusLabel(status)}
      </Badge>
    );
  }

  if (isClientAttentionStatus(status)) {
    return (
      <Badge variant="destructive" className="rounded-full px-3 py-1 text-[10px] font-bold">
        {formatClientBillingStatusLabel(status)}
      </Badge>
    );
  }

  return (
    <Badge variant="secondary" className="rounded-full px-3 py-1 text-[10px] font-bold">
      {formatClientBillingStatusLabel(status)}
    </Badge>
  );
}

export function FranchiseeClientsView({
  cityLabels,
}: FranchiseeClientsViewProps) {
  const [statusFilter, setStatusFilter] = useState<ClientStatusFilter>('ALL');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<ClientSortState>({
    sortBy: 'establishmentName',
    sortOrder: 'asc',
  });

  const clientsQuery = useQuery({
    queryKey: ['franchisee-clients', page, statusFilter],
    queryFn: () => listFranchiseeClients({ page, limit: 20 }),
    placeholderData: keepPreviousData,
  });

  const statsQuery = useQuery({
    queryKey: ['franchisee-clients-stats'],
    queryFn: () => listFranchiseeClients({ page: 1, limit: 200 }),
  });

  const primaryCityLabel = cityLabels[0] ?? 'sua franquia';

  const filteredRows = useMemo(() => {
    const rows = clientsQuery.data?.data ?? [];
    const filtered = rows.filter((client) =>
      clientStatusFilterMatches(client, statusFilter),
    );
    return sortClientRows(filtered, sort);
  }, [clientsQuery.data?.data, sort, statusFilter]);

  const stats = useMemo(
    () => summarizeClientStatuses(statsQuery.data?.data ?? []),
    [statsQuery.data?.data],
  );

  const meta = clientsQuery.data?.meta;

  function handleWhatsAppContact(
    client: (typeof filteredRows)[number],
  ) {
    track('franchisee_client_monitored', {
      client_payment_status: toAnalyticsClientPaymentStatus(client.billingStatus),
    });
  }

  function handleSort(field: ClientSortField) {
    setSort((current) => toggleClientSortField(field, current));
  }

  return (
    <div className="space-y-8" data-testid="franchisee-clients-view">
      <header className="card-elevated flex flex-col gap-4 rounded-2xl border border-border/80 bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Badge className="gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              Franquia {primaryCityLabel}
            </Badge>
            <h1 className="text-xl font-bold text-foreground">
              Gestão de Clientes & Adimplência
            </h1>
          </div>
          <p className="text-xs text-muted-foreground">
            Monitore trial, carência e contate comerciantes via WhatsApp.
          </p>
        </div>

        <Link
          href="/comissoes"
          className="inline-flex min-h-[44px] items-center rounded-xl bg-primary/10 px-3.5 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/15"
        >
          Ver extrato de comissões
        </Link>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CommissionStatCard
          label="Total de clientes"
          value={`${statsQuery.data?.meta.total ?? stats.total} cadastrados`}
          caption={statsQuery.isLoading ? 'Carregando resumo…' : 'Estabelecimentos nas suas cidades'}
        />
        <CommissionStatCard
          label="Adimplentes (ativos)"
          value={`${stats.active} unidades`}
          variant="positive"
          className="border-[var(--color-success-default)]/20 bg-[color-mix(in_srgb,var(--color-success-surface)_15%,transparent)]"
        />
        <CommissionStatCard
          label="Em período de trial"
          value={`${stats.trial} novos`}
          className="border-[var(--color-warning-default)]/20 bg-[color-mix(in_srgb,var(--color-warning-surface)_15%,transparent)]"
        />
        <CommissionStatCard
          label="Inadimplente (em carência)"
          value={`${stats.grace} alerta(s)`}
          className="border-[var(--color-error-default)]/20 bg-[color-mix(in_srgb,var(--color-error-surface)_15%,transparent)]"
        />
      </div>

      <div
        className="card-elevated overflow-hidden rounded-2xl border border-border/80 bg-card"
        data-component="DataTable"
      >
        <div className="flex flex-col gap-3 border-b border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-foreground">
              Lista de estabelecimentos e donos
            </h2>
            <p className="text-xs text-muted-foreground">
              Acompanhe a situação de cada comerciante em {primaryCityLabel}.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="client-status-filter" className="sr-only">
              Filtrar por status
            </label>
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as ClientStatusFilter);
                setPage(1);
              }}
            >
              <SelectTrigger id="client-status-filter" className="min-h-[44px] w-full sm:w-[220px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos os status</SelectItem>
                <SelectItem value="ACTIVE">Adimplentes</SelectItem>
                <SelectItem value="TRIAL">Em trial</SelectItem>
                <SelectItem value="GRACE">Em carência</SelectItem>
                <SelectItem value="SUSPENDED">Suspensos</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table className="min-w-[960px]">
            <TableCaption className="sr-only">
              Clientes da franquia com status de pagamento e contato WhatsApp
            </TableCaption>
            <TableHeader>
              <TableRow className="border-border bg-muted/40 hover:bg-muted/40">
                <SortableHeader
                  label="Estabelecimento"
                  field="establishmentName"
                  sort={sort}
                  onSort={handleSort}
                  className="px-4 py-3"
                />
                <SortableHeader
                  label="Proprietário / contato"
                  field="ownerName"
                  sort={sort}
                  onSort={handleSort}
                  className="px-4 py-3"
                />
                <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Plano & módulos
                </TableHead>
                <SortableHeader
                  label="Status pagamento"
                  field="billingStatus"
                  sort={sort}
                  onSort={handleSort}
                  className="px-4 py-3"
                />
                <TableHead className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Atendimento
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clientsQuery.isLoading && filteredRows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="px-4 py-16 text-center">
                    <Loader2
                      className="mx-auto h-6 w-6 animate-spin text-muted-foreground"
                      aria-hidden="true"
                    />
                    <p className="mt-3 text-sm text-muted-foreground">
                      Carregando clientes…
                    </p>
                  </TableCell>
                </TableRow>
              ) : filteredRows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="px-4 py-16 text-center">
                    <p className="text-sm font-semibold text-foreground">
                      Nenhum cliente encontrado
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Ajuste o filtro de status ou aguarde novos cadastros.
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredRows.map((client) => {
                  const whatsAppUrl = buildWhatsAppUrl(
                    client.ownerPhone,
                    client.ownerName,
                    client.establishmentName,
                    primaryCityLabel,
                  );
                  const isAttention = isClientAttentionStatus(client.billingStatus);

                  return (
                    <TableRow
                      key={client.establishmentId}
                      className={cn(
                        'text-xs transition-colors hover:bg-muted/30',
                        isAttention &&
                          'bg-[color-mix(in_srgb,var(--color-error-surface)_15%,transparent)]',
                      )}
                    >
                      <TableCell className="px-4 py-3.5 font-bold text-foreground">
                        {client.establishmentName}
                        {isAttention ? (
                          <span className="mt-0.5 block text-[10px] font-semibold text-[var(--color-error-default)]">
                            Risco de suspensão — acompanhar cobrança
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-foreground">
                        {formatOwnerContact(client.ownerName, client.ownerPhone)}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-muted-foreground">
                        {buildClientPlanLabel(client)}
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <ClientStatusBadge status={client.billingStatus} />
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-right">
                        {whatsAppUrl ? (
                          <Button
                            asChild
                            size="sm"
                            variant={isAttention ? 'destructive' : 'default'}
                            className={cn(
                              'min-h-[44px] gap-1.5 text-xs font-bold',
                              !isAttention &&
                                'bg-[var(--color-success-default)] hover:bg-[var(--color-success-default)]/90',
                            )}
                          >
                            <a
                              href={whatsAppUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => handleWhatsAppContact(client)}
                            >
                              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              {isAttention ? 'Auxiliar cobrança' : 'WhatsApp'}
                            </a>
                          </Button>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">
                            Sem telefone
                          </span>
                        )}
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
            Exibindo {filteredRows.length} de {meta?.total ?? 0} clientes
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="min-h-[44px]"
              disabled={!meta || meta.page <= 1 || clientsQuery.isFetching}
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
                clientsQuery.isFetching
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
