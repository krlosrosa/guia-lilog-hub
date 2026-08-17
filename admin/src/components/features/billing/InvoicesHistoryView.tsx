'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, FileText, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { listEstablishmentInvoices } from '~/actions/owner-billing.actions';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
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
import { formatMonthlyPrice } from '~/features/admin-billing/billing-formatters';
import { CityContextChip } from '~/features/establishment-owner/city-context-chip';
import {
  buildDueDateCaption,
  formatInvoiceAmount,
  formatInvoiceSortOrder,
  formatInvoiceStatusLabel,
  isPayableInvoice,
  resolveSortAria,
  toggleSortField,
} from '~/features/owner-billing/invoice-history.helpers';
import type {
  EstablishmentInvoiceListItemDto,
  InvoiceSortField,
  InvoiceSortState,
  InvoiceStatusFilter,
  InvoicesHistoryPageData,
} from '~/features/owner-billing/invoice-history.types';
import { formatBillingDate } from '~/features/owner-billing/owner-billing.helpers';
import { cn } from '~/lib/utils';

type InvoicesHistoryViewProps = InvoicesHistoryPageData & {
  cityName: string;
  stateCode: string;
};

type SortableHeaderProps = {
  label: string;
  field: InvoiceSortField;
  sort: InvoiceSortState;
  onSort: (field: InvoiceSortField) => void;
  className?: string;
};

function SortableHeader({
  label,
  field,
  sort,
  onSort,
  className,
}: SortableHeaderProps) {
  const ariaSort = resolveSortAria(field, sort);
  const isActive = sort.sortBy === field;

  return (
    <TableHead className={className}>
      <button
        type="button"
        onClick={() => onSort(field)}
        aria-sort={ariaSort}
        aria-label={`Ordenar por ${label}, ordem ${isActive ? formatInvoiceSortOrder(sort.sortOrder) : 'nenhuma'}`}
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

function InvoiceStatusBadge({ invoice }: { invoice: EstablishmentInvoiceListItemDto }) {
  if (invoice.status === 'RECEIVED' || invoice.status === 'CONFIRMED') {
    return (
      <Badge variant="success" className="rounded-full px-3 py-1 text-[10px] font-bold">
        {formatInvoiceStatusLabel(invoice.status)}
      </Badge>
    );
  }

  if (invoice.status === 'OVERDUE' || invoice.status === 'PENDING') {
    return (
      <Badge
        variant="destructive"
        className="rounded-full px-3 py-1 text-[10px] font-bold"
      >
        {formatInvoiceStatusLabel(invoice.status)}
      </Badge>
    );
  }

  return (
    <Badge variant="secondary" className="rounded-full px-3 py-1 text-[10px] font-bold">
      {formatInvoiceStatusLabel(invoice.status)}
    </Badge>
  );
}

function InvoiceActionCell({ invoice }: { invoice: EstablishmentInvoiceListItemDto }) {
  if (isPayableInvoice(invoice)) {
    if (invoice.invoiceUrl) {
      return (
        <Button
          asChild
          size="sm"
          className="min-h-[44px] gap-1.5 text-xs font-bold"
        >
          <a
            href={invoice.invoiceUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`invoice-pay-link-${invoice.id}`}
          >
            Pagar fatura
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </Button>
      );
    }

    return (
      <span
        className="inline-block max-w-[12rem] text-left text-[10px] leading-snug text-muted-foreground"
        data-testid={`invoice-pay-unavailable-${invoice.id}`}
      >
        Link de pagamento indisponível para esta fatura legada.
      </span>
    );
  }

  if (invoice.invoiceUrl) {
    return (
      <Button
        asChild
        variant="secondary"
        size="sm"
        className="min-h-[44px] text-xs font-semibold"
      >
        <a
          href={invoice.invoiceUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Recibo PDF
        </a>
      </Button>
    );
  }

  return <span className="text-[10px] text-muted-foreground">—</span>;
}

export function InvoicesHistoryView({
  establishments,
  initialEstablishmentId,
  cityName,
  stateCode,
}: InvoicesHistoryViewProps) {
  const [selectedEstablishmentId, setSelectedEstablishmentId] = useState(
    initialEstablishmentId ?? establishments[0]?.id ?? '',
  );
  const [statusFilter, setStatusFilter] = useState<InvoiceStatusFilter | 'ALL'>(
    'ALL',
  );
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<InvoiceSortState>({
    sortBy: 'dueDate',
    sortOrder: 'desc',
  });

  const queryStatus = statusFilter === 'ALL' ? undefined : statusFilter;

  const invoicesQuery = useQuery({
    queryKey: [
      'owner-invoices',
      selectedEstablishmentId,
      page,
      queryStatus,
      sort.sortBy,
      sort.sortOrder,
    ],
    queryFn: () =>
      listEstablishmentInvoices({
        establishmentId: selectedEstablishmentId,
        page,
        limit: 20,
        status: queryStatus,
        sortBy: sort.sortBy,
        sortOrder: sort.sortOrder,
      }),
    enabled: Boolean(selectedEstablishmentId),
    placeholderData: keepPreviousData,
  });

  const selectedEstablishmentName = useMemo(
    () =>
      establishments.find((establishment) => establishment.id === selectedEstablishmentId)
        ?.name ?? 'Estabelecimento',
    [establishments, selectedEstablishmentId],
  );

  const summary = invoicesQuery.data?.summary;
  const invoices = invoicesQuery.data?.data ?? [];
  const meta = invoicesQuery.data?.meta;

  function handleSort(field: InvoiceSortField) {
    setSort((current) => toggleSortField(field, current));
    setPage(1);
  }

  return (
    <div className="space-y-8" data-testid="invoices-history-view">
      <header className="card-elevated flex flex-col gap-4 rounded-2xl border border-border/80 bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            href="/assinaturas"
            aria-label="Voltar para assinaturas"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors hover:bg-muted/80"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-foreground">
              Histórico de Faturas & Recibos
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Transações e comprovantes emitidos pelo gateway Asaas.
            </p>
            <div className="mt-3">
              <CityContextChip cityName={cityName} stateCode={stateCode} />
            </div>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="rounded-2xl border border-border/80 p-4 shadow-sm">
          <span className="text-xs text-muted-foreground">
            Total Pago (Últimos 12 meses)
          </span>
          <span className="mt-1 block text-2xl font-extrabold text-foreground">
            {summary ? formatMonthlyPrice(summary.paidTotalLast12Months) : '—'}
          </span>
          <span className="text-[10px] font-medium text-[var(--color-success-default)]">
            {summary
              ? `${summary.paidCountLast12Months} faturas quitadas`
              : 'Carregando resumo'}
          </span>
        </Card>

        <Card className="rounded-2xl border border-[var(--color-error-default)]/30 bg-[color-mix(in_srgb,var(--color-error-surface)_30%,transparent)] p-4 shadow-sm">
          <span className="text-xs text-muted-foreground">
            Faturas em Aberto / Vencidas
          </span>
          <span className="mt-1 block text-2xl font-extrabold text-[var(--color-error-default)]">
            {summary ? formatMonthlyPrice(summary.openTotal) : '—'}
          </span>
          <span className="text-[10px] font-bold text-[var(--color-error-foreground)]">
            {summary
              ? `${summary.openCount} fatura(s) pendente(s) — ${selectedEstablishmentName}`
              : 'Carregando resumo'}
          </span>
        </Card>

        <Card className="rounded-2xl border border-border/80 p-4 shadow-sm">
          <span className="text-xs text-muted-foreground">
            Próxima Fatura Programada
          </span>
          <span className="mt-1 block text-2xl font-extrabold text-primary">
            {summary?.nextScheduledDueDate
              ? formatBillingDate(summary.nextScheduledDueDate)
              : '—'}
          </span>
          <span className="text-[10px] font-medium text-muted-foreground">
            {summary?.nextScheduledAmount
              ? `${selectedEstablishmentName} • ${formatMonthlyPrice(summary.nextScheduledAmount)}`
              : 'Nenhuma cobrança programada'}
          </span>
        </Card>
      </div>

      <div
        className="card-elevated overflow-hidden rounded-2xl border border-border/80 bg-card"
        data-component="DataTable"
      >
        <div className="flex flex-col gap-3 border-b border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <span className="text-xs font-bold text-muted-foreground">
              Filtrar por:
            </span>
            <Select
              value={selectedEstablishmentId}
              onValueChange={(value) => {
                setSelectedEstablishmentId(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="min-h-[44px] w-full sm:w-[240px]">
                <SelectValue placeholder="Estabelecimento" />
              </SelectTrigger>
              <SelectContent>
                {establishments.map((establishment) => (
                  <SelectItem key={establishment.id} value={establishment.id}>
                    {establishment.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <span className="text-xs text-muted-foreground">Status:</span>
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as InvoiceStatusFilter | 'ALL');
                setPage(1);
              }}
            >
              <SelectTrigger className="min-h-[44px] w-full sm:w-[220px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todas as Situações</SelectItem>
                <SelectItem value="PAID">Apenas Pagas</SelectItem>
                <SelectItem value="OPEN">Apenas Pendentes/Vencidas</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table className="min-w-[960px]">
            <TableCaption className="sr-only">
              Histórico de faturas do estabelecimento selecionado
            </TableCaption>
            <TableHeader>
              <TableRow className="border-border bg-muted/40 hover:bg-muted/40">
                <SortableHeader
                  label="Competência / Venc."
                  field="dueDate"
                  sort={sort}
                  onSort={handleSort}
                  className="px-4 py-3"
                />
                <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Estabelecimento
                </TableHead>
                <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Itens da Fatura
                </TableHead>
                <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Método
                </TableHead>
                <SortableHeader
                  label="Valor Total"
                  field="amount"
                  sort={sort}
                  onSort={handleSort}
                  className="px-4 py-3"
                />
                <SortableHeader
                  label="Status"
                  field="status"
                  sort={sort}
                  onSort={handleSort}
                  className="px-4 py-3"
                />
                <TableHead className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Ação
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoicesQuery.isLoading && invoices.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="px-4 py-16 text-center">
                    <Loader2
                      className="mx-auto h-6 w-6 animate-spin text-muted-foreground"
                      aria-hidden="true"
                    />
                    <p className="mt-3 text-sm text-muted-foreground">
                      Carregando faturas...
                    </p>
                  </TableCell>
                </TableRow>
              ) : invoices.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="px-4 py-16 text-center">
                    <p className="text-sm font-semibold text-foreground">
                      Nenhuma fatura encontrada
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Ajuste os filtros ou aguarde novas cobranças do gateway.
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                invoices.map((invoice) => {
                  const isAttention =
                    invoice.status === 'OVERDUE' || invoice.status === 'PENDING';

                  return (
                    <TableRow
                      key={invoice.id}
                      className={cn(
                        'text-xs transition-colors hover:bg-muted/30',
                        isAttention &&
                          'bg-[color-mix(in_srgb,var(--color-error-surface)_20%,transparent)]',
                      )}
                    >
                      <TableCell className="px-4 py-3.5 font-semibold text-foreground">
                        {formatBillingDate(invoice.dueDate)}
                        <span className="mt-0.5 block text-[10px] font-normal text-muted-foreground">
                          {buildDueDateCaption(invoice)}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 font-bold text-foreground">
                        {selectedEstablishmentName}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-foreground">
                        {invoice.description}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-muted-foreground">
                        {invoice.paymentMethodLabel}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-3.5 font-extrabold',
                          isAttention
                            ? 'text-[var(--color-error-default)]'
                            : 'text-foreground',
                        )}
                      >
                        {formatInvoiceAmount(invoice.amount)}
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <InvoiceStatusBadge invoice={invoice} />
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-right">
                        <InvoiceActionCell invoice={invoice} />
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
            Exibindo {invoices.length} de {meta?.total ?? 0} faturas
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="min-h-[44px]"
              disabled={!meta || meta.page <= 1 || invoicesQuery.isFetching}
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
                invoicesQuery.isFetching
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
