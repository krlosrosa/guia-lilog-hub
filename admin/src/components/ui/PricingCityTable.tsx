'use client';

import { PencilLine } from 'lucide-react';

import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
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
  cityLabel,
  formatCommissionRate,
  formatMonthlyPrice,
  subdomainLabel,
} from '~/features/admin-billing/billing-formatters';
import type { PricingCityRow, WalletLinkStatus } from '~/features/admin-billing/billing.types';
import { cn } from '~/lib/utils';

export type PricingCityTableProps = {
  rows: PricingCityRow[];
  onEditPrice: (row: PricingCityRow) => void;
  isPending?: boolean;
};

function WalletStatusBadge({ status }: { status: WalletLinkStatus }) {
  if (status === 'CONNECTED') {
    return (
      <Badge variant="success" className="text-[10px] font-bold">
        Conectada
      </Badge>
    );
  }

  if (status === 'PENDING') {
    return (
      <Badge
        className="border-transparent bg-[var(--color-warning-surface)] text-[10px] font-bold text-[var(--color-warning-foreground)]"
      >
        Pendente Wallet
      </Badge>
    );
  }

  return <span className="text-muted-foreground">100% Retido Plataforma</span>;
}

export function PricingCityTable({
  rows,
  onEditPrice,
  isPending = false,
}: PricingCityTableProps) {
  return (
    <div className="card-elevated overflow-hidden rounded-xl border border-border/80 bg-card">
      <div className="border-b border-border bg-muted/40 px-5 py-4">
        <h2 className="text-sm font-semibold text-foreground">
          Preço da Mensalidade por Cidade
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Defina o valor base cobrado por cada estabelecimento cadastrado no
          município.
        </p>
      </div>

      <Table>
        <TableCaption className="sr-only">
          Tabela de preços de mensalidade por cidade com franquia vinculada e
          status da carteira Asaas
        </TableCaption>
        <TableHeader>
          <TableRow className="border-border bg-muted/50 hover:bg-muted/50">
            <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wide">
              Cidade / Subdomínio
            </TableHead>
            <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wide">
              Mensalidade Atual
            </TableHead>
            <TableHead className="hidden px-4 py-3 text-xs font-semibold uppercase tracking-wide lg:table-cell">
              Franquia Vinculada
            </TableHead>
            <TableHead className="hidden px-4 py-3 text-xs font-semibold uppercase tracking-wide md:table-cell">
              Taxa de Comissão Split
            </TableHead>
            <TableHead className="hidden px-4 py-3 text-xs font-semibold uppercase tracking-wide sm:table-cell">
              Carteira Asaas
            </TableHead>
            <TableHead className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide">
              Ação
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={6} className="px-4 py-12 text-center">
                <p className="text-sm font-medium text-foreground">
                  Nenhuma cidade cadastrada
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Cadastre cidades antes de configurar a mensalidade.
                </p>
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => {
              const awaitingPricing = row.pricingStatus === 'AWAITING_PRICING';
              const walletPending = row.franchise?.walletStatus === 'PENDING';
              const actionLabel = awaitingPricing ? 'Definir Preço' : 'Editar Preço';

              return (
                <TableRow
                  key={row.cityId}
                  className={cn(
                    walletPending && 'bg-[color-mix(in_srgb,var(--color-warning-surface)_30%,transparent)]',
                  )}
                >
                  <TableCell className="px-4 py-3.5">
                    <span className="block text-sm font-semibold text-foreground">
                      {cityLabel(row.cityName, row.stateCode)}
                    </span>
                    <span
                      className={cn(
                        'block text-[10px]',
                        row.cityIsActive
                          ? 'text-muted-foreground'
                          : 'font-medium text-[var(--color-warning-foreground)]',
                      )}
                    >
                      {row.cityIsActive
                        ? subdomainLabel(row.slug)
                        : 'Nova Cidade Liberada'}
                    </span>
                  </TableCell>
                  <TableCell className="px-4 py-3.5">
                    {row.monthlyPrice !== null ? (
                      <span className="text-sm font-bold text-primary">
                        {formatMonthlyPrice(row.monthlyPrice)}
                      </span>
                    ) : (
                      <span className="text-sm font-bold text-[var(--color-warning-default)]">
                        Não Configurado
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="hidden px-4 py-3.5 lg:table-cell">
                    {row.franchise ? (
                      <span className="text-sm text-foreground">
                        {row.franchise.franchiseeName}
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        Sem Franquia (Direto Plataforma)
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="hidden px-4 py-3.5 md:table-cell">
                    {row.franchise ? (
                      <span className="text-sm font-semibold text-foreground">
                        {formatCommissionRate(row.franchise.commissionRate)}
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        0,00% (Sem Split)
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="hidden px-4 py-3.5 sm:table-cell">
                    {row.franchise ? (
                      <WalletStatusBadge status={row.franchise.walletStatus} />
                    ) : (
                      <WalletStatusBadge status="NONE" />
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 text-right">
                    <Button
                      type="button"
                      variant={awaitingPricing || walletPending ? 'default' : 'secondary'}
                      size="sm"
                      className="min-h-[44px] min-w-[44px] px-3"
                      disabled={isPending}
                      aria-label={`${actionLabel} para ${cityLabel(row.cityName, row.stateCode)}`}
                      onClick={() => onEditPrice(row)}
                    >
                      <PencilLine className="h-4 w-4" aria-hidden="true" />
                      {actionLabel}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
