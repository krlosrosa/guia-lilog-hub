'use client';

import { Pencil, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import { toggleFranchiseeStatus } from '~/actions/franchisees.actions';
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
import { FranchiseePagination } from '~/features/franchisees/franchisee-pagination';
import {
  formatBrazilianPhone,
  formatCommissionRate,
  type FranchiseeListItemDto,
} from '~/features/franchisees/franchisee.types';
import { cn } from '~/lib/utils';

type FranchiseeTableProps = {
  franchisees: FranchiseeListItemDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  cityId?: string;
  isActive?: string;
};

export function FranchiseeTable({
  franchisees,
  page,
  limit,
  total,
  totalPages,
  search,
  cityId,
  isActive,
}: FranchiseeTableProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleToggle(franchisee: FranchiseeListItemDto) {
    startTransition(async () => {
      await toggleFranchiseeStatus(franchisee.id, !franchisee.isActive);
      router.refresh();
    });
  }

  return (
    <div className="card-elevated overflow-hidden rounded-xl border border-border/80 bg-card">
      <Table>
        <TableCaption className="sr-only">
          Lista de franqueados cadastrados
        </TableCaption>
        <TableHeader>
          <TableRow className="border-border bg-muted/50 hover:bg-muted/50">
            <TableHead className="px-5 py-3.5 font-medium">Nome</TableHead>
            <TableHead className="hidden px-5 py-3.5 font-medium md:table-cell">
              E-mail
            </TableHead>
            <TableHead className="hidden px-5 py-3.5 font-medium lg:table-cell">
              Telefone
            </TableHead>
            <TableHead className="w-24 px-5 py-3.5 font-medium">
              Comissão
            </TableHead>
            <TableHead className="w-20 px-5 py-3.5 text-center font-medium">
              Cidades
            </TableHead>
            <TableHead className="w-28 px-5 py-3.5 font-medium">Status</TableHead>
            <TableHead className="w-44 px-5 py-3.5 text-right font-medium">
              Ações
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {franchisees.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={7} className="p-0">
                <div className="flex flex-col items-center px-6 py-16 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                    <Users
                      className="h-5 w-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-4 font-medium text-foreground">
                    Nenhum franqueado encontrado
                  </p>
                  <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    Ajuste os filtros ou cadastre um novo operador regional.
                  </p>
                  <Button asChild className="mt-6 min-h-[44px]">
                    <Link href="/franqueados/novo">Novo franqueado</Link>
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ) : (
            franchisees.map((franchisee) => (
              <TableRow
                key={franchisee.id}
                className={cn(
                  'table-row-hover',
                  !franchisee.isActive && 'bg-muted/20',
                )}
              >
                <TableCell className="px-5 py-4 font-medium text-foreground">
                  {franchisee.name}
                </TableCell>
                <TableCell className="hidden px-5 py-4 text-muted-foreground md:table-cell">
                  {franchisee.email}
                </TableCell>
                <TableCell className="hidden px-5 py-4 tabular-nums lg:table-cell">
                  {formatBrazilianPhone(franchisee.phone)}
                </TableCell>
                <TableCell className="px-5 py-4 tabular-nums">
                  {formatCommissionRate(franchisee.commissionRate)}
                </TableCell>
                <TableCell className="px-5 py-4 text-center">
                  <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-md bg-muted px-2 text-xs font-medium">
                    {franchisee.cityCount}
                  </span>
                </TableCell>
                <TableCell className="px-5 py-4">
                  {franchisee.isActive ? (
                    <Badge
                      variant="success"
                      className="rounded-full ring-1 ring-[var(--color-success-default)]/20"
                    >
                      Ativo
                    </Badge>
                  ) : (
                    <Badge
                      variant="secondary"
                      className="rounded-full ring-1 ring-border"
                    >
                      Inativo
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="px-5 py-4 text-right">
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    <Link
                      href={`/franqueados/${franchisee.id}/editar`}
                      className="inline-flex min-h-[44px] items-center gap-1 px-1 text-sm font-medium text-foreground underline-offset-2 transition-colors hover:underline"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Editar
                    </Link>
                    <span className="text-border" aria-hidden="true">
                      |
                    </span>
                    <button
                      type="button"
                      className="inline-flex min-h-[44px] items-center px-1 text-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
                      disabled={pending}
                      onClick={() => handleToggle(franchisee)}
                      aria-label={
                        franchisee.isActive
                          ? `Desativar ${franchisee.name}`
                          : `Ativar ${franchisee.name}`
                      }
                    >
                      {franchisee.isActive ? 'Desativar' : 'Ativar'}
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      <FranchiseePagination
        page={page}
        limit={limit}
        total={total}
        totalPages={totalPages}
        search={search}
        cityId={cityId}
        isActive={isActive}
      />
    </div>
  );
}
