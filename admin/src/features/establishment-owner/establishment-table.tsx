'use client';

import { Building2, Pencil } from 'lucide-react';
import Link from 'next/link';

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
import { CompletionStatusBadge } from '~/features/establishment-owner/completion-status-badge';
import { EstablishmentDeactivateButton } from '~/features/establishment-owner/establishment-deactivate-button';
import {
  buildEstablishmentEditorHref,
  resumeHintToTabId,
} from '~/features/establishment-owner/establishment-tabs/establishment-tabs.helpers';
import { ESTABLISHMENT_TAB_GROUP_META } from '~/features/establishment-owner/establishment-tabs/establishment-tabs.types';
import {
  formatEstablishmentTaxonomyLabel,
  type EstablishmentListItemDto,
} from '~/features/establishment-owner/establishment.types';
import { cn } from '~/lib/utils';

type EstablishmentTableProps = {
  establishments: EstablishmentListItemDto[];
};

function PendingField() {
  return <span className="italic text-muted-foreground">Pendente</span>;
}

function buildEditorHref(establishment: EstablishmentListItemDto): string {
  if (establishment.isComplete) {
    return buildEstablishmentEditorHref(establishment.id);
  }

  return buildEstablishmentEditorHref(
    establishment.id,
    resumeHintToTabId(establishment.resumeGroupHint),
  );
}

export function EstablishmentTable({ establishments }: EstablishmentTableProps) {
  return (
    <div
      className="card-elevated hidden overflow-hidden rounded-2xl border border-border/80 bg-card md:block"
      data-component="DataTable"
    >
      <div className="overflow-x-auto">
        <Table className="min-w-[720px]">
          <TableCaption className="sr-only">
            Estabelecimentos cadastrados nesta cidade
          </TableCaption>
          <TableHeader>
            <TableRow className="border-border bg-muted/40 hover:bg-muted/40">
              <TableHead className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Nome
              </TableHead>
              <TableHead className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Categoria
              </TableHead>
              <TableHead className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Endereço
              </TableHead>
              <TableHead className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Cadastro
              </TableHead>
              <TableHead className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Status
              </TableHead>
              <TableHead className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {establishments.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="p-0">
                  <div className="flex flex-col items-center px-6 py-20 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <Building2
                        className="h-6 w-6"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-5 text-lg font-semibold text-foreground">
                      Nenhum estabelecimento cadastrado
                    </p>
                    <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                      Comece com o nome do seu negócio — você completa o resto
                      depois, no seu ritmo.
                    </p>
                    <Button asChild className="mt-6 min-h-[44px] rounded-xl">
                      <Link href="/estabelecimentos/novo">
                        Novo estabelecimento
                      </Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              establishments.map((establishment) => {
                const categoryLabel = formatEstablishmentTaxonomyLabel({
                  categoryName: establishment.categoryName,
                  subcategoryName: establishment.subcategoryName,
                  category: establishment.category,
                });
                const editorHref = buildEditorHref(establishment);
                const resumeTabId = resumeHintToTabId(establishment.resumeGroupHint);
                const resumeLabel = ESTABLISHMENT_TAB_GROUP_META[resumeTabId].title;

                return (
                  <TableRow
                    key={establishment.id}
                    className={cn(
                      'transition-colors hover:bg-muted/30',
                      !establishment.isComplete && 'bg-accent-muted/15',
                      !establishment.isActive && 'opacity-80',
                    )}
                  >
                    <TableCell className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <Building2 className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="font-medium text-foreground">
                          {establishment.name}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      {categoryLabel ? (
                        <span className="text-sm text-muted-foreground">
                          {categoryLabel}
                        </span>
                      ) : (
                        <PendingField />
                      )}
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      {establishment.addressSummary ? (
                        <span className="text-sm text-muted-foreground">
                          {establishment.addressSummary}
                        </span>
                      ) : (
                        <PendingField />
                      )}
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      <CompletionStatusBadge
                        isComplete={establishment.isComplete}
                      />
                      {!establishment.isComplete ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Próximo: {resumeLabel}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      {establishment.isActive ? (
                        <Badge
                          variant="success"
                          className="rounded-full px-3 py-1 ring-1 ring-[var(--color-success-default)]/20"
                        >
                          Ativo
                        </Badge>
                      ) : (
                        <Badge
                          variant="secondary"
                          className="rounded-full px-3 py-1 ring-1 ring-border"
                        >
                          Inativo
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {establishment.isComplete ? (
                          <Link
                            href={editorHref}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted/50"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Editar
                          </Link>
                        ) : (
                          <Link
                            href={editorHref}
                            className="inline-flex min-h-[40px] items-center rounded-xl border border-accent bg-accent-muted/40 px-3.5 py-2 text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent-muted"
                          >
                            Continuar cadastro
                          </Link>
                        )}
                        {establishment.isActive ? (
                          <EstablishmentDeactivateButton
                            establishmentId={establishment.id}
                            establishmentName={establishment.name}
                          />
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
