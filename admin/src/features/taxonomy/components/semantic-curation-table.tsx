'use client';

import { Sparkles } from 'lucide-react';
import Link from 'next/link';

import { ConfidenceBadge } from '~/features/taxonomy/components/badges/confidence-badge';
import { IndexStatusBadge } from '~/features/taxonomy/components/badges/index-status-badge';
import { OriginBadge } from '~/features/taxonomy/components/badges/origin-badge';
import { TaxonomyPagination } from '~/features/taxonomy/components/taxonomy-pagination';
import type { CurationListItemDto, CurationStats } from '~/features/taxonomy/taxonomy.types';
import { cn } from '~/lib/utils';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';

type SemanticCurationTableProps = {
  items: CurationListItemDto[];
  stats: CurationStats;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  cityId?: string;
  priority?: string;
  basePath?: string;
  paginationQuery?: Record<string, string | undefined>;
  detailPathBuilder?: (establishmentId: string) => string;
};

function StatPill({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        'stat-pill rounded-xl border px-4 py-3',
        highlight
          ? 'border-[color-mix(in_srgb,var(--color-warning-default)_30%,transparent)] bg-[var(--color-warning-surface)]'
          : 'border-border/80',
      )}
    >
      <p
        className={cn(
          'text-xs font-medium',
          highlight
            ? 'text-[var(--color-warning-foreground)]'
            : 'text-muted-foreground',
        )}
      >
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
        {value}
      </p>
    </div>
  );
}

export function SemanticCurationTable({
  items,
  stats,
  page,
  limit,
  total,
  totalPages,
  search,
  cityId,
  priority,
  basePath = '/taxonomia/curadoria',
  paginationQuery,
  detailPathBuilder,
}: SemanticCurationTableProps) {
  const buildDetailHref = (establishmentId: string) =>
    detailPathBuilder?.(establishmentId) ??
    `${basePath}/${establishmentId}`;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatPill label="Baixa confiança" value={stats.lowConfidence} highlight />
        <StatPill label="Não classificados" value={stats.unclassified} />
        <StatPill label="Índice STALE" value={stats.stale} highlight />
        <StatPill label="Corrigidos (humano)" value={stats.curated} />
      </div>

      <div className="card-elevated overflow-hidden rounded-xl border border-border/80 bg-card">
        <Table>
          <TableCaption className="sr-only">
            Estabelecimentos para curadoria do enriquecimento por IA
          </TableCaption>
          <TableHeader>
            <TableRow className="border-border bg-muted/50 hover:bg-muted/50">
              <TableHead className="px-5 py-3.5 font-medium">
                Estabelecimento
              </TableHead>
              <TableHead className="hidden px-5 py-3.5 font-medium md:table-cell">
                Cidade
              </TableHead>
              <TableHead className="px-5 py-3.5 font-medium">
                Subcategoria sugerida
              </TableHead>
              <TableHead className="px-5 py-3.5 font-medium">Confiança</TableHead>
              <TableHead className="px-5 py-3.5 font-medium">Índice</TableHead>
              <TableHead className="w-28 px-5 py-3.5 text-right font-medium">
                Ação
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="p-0">
                  <div className="flex flex-col items-center px-6 py-16 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                      <Sparkles
                        className="h-5 w-5 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-4 font-medium text-foreground">
                      Nenhum estabelecimento neste filtro
                    </p>
                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                      Ajuste os filtros de prioridade ou busca.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => (
                <TableRow
                  key={item.establishmentId}
                  className="transition-colors hover:bg-muted/40"
                >
                  <TableCell className="px-5 py-4 font-medium">
                    {item.name}
                  </TableCell>
                  <TableCell className="hidden px-5 py-4 text-muted-foreground md:table-cell">
                    {item.cityName} — {item.cityStateCode}
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    {item.suggestedCategoryName ? (
                      <span className="inline-flex flex-wrap items-center gap-2">
                        {item.suggestedCategoryName}
                        <OriginBadge source={item.profileSource} />
                      </span>
                    ) : (
                      <span className="italic text-muted-foreground">
                        Não classificado
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    <ConfidenceBadge confidence={item.confidence} />
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    <IndexStatusBadge status={item.indexStatus} />
                  </TableCell>
                  <TableCell className="px-5 py-4 text-right">
                    <Link
                      href={buildDetailHref(item.establishmentId)}
                      className="inline-flex min-h-[44px] items-center text-sm font-medium text-foreground underline-offset-2 hover:underline"
                    >
                      Revisar
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TaxonomyPagination
          basePath={basePath}
          page={page}
          limit={limit}
          total={total}
          totalPages={totalPages}
          query={paginationQuery ?? { search, cityId, priority }}
          itemLabel="estabelecimentos"
        />
      </div>
    </div>
  );
}
