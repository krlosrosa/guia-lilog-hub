'use client';

import { ArrowRight, Building2, Pencil } from 'lucide-react';
import Link from 'next/link';

import { Button } from '~/components/ui/button';
import { Badge } from '~/components/ui/badge';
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

type EstablishmentListCardsProps = {
  establishments: EstablishmentListItemDto[];
};

function buildEditorHref(establishment: EstablishmentListItemDto): string {
  if (establishment.isComplete) {
    return buildEstablishmentEditorHref(establishment.id);
  }

  return buildEstablishmentEditorHref(
    establishment.id,
    resumeHintToTabId(establishment.resumeGroupHint),
  );
}

function buildResumeLabel(establishment: EstablishmentListItemDto): string {
  const tabId = resumeHintToTabId(establishment.resumeGroupHint);
  return ESTABLISHMENT_TAB_GROUP_META[tabId].title;
}

export function EstablishmentListCards({
  establishments,
}: EstablishmentListCardsProps) {
  if (establishments.length === 0) {
    return (
      <div className="rounded-2xl border border-border/80 bg-card p-8 text-center md:hidden">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Building2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-5 text-lg font-semibold text-foreground">
          Nenhum estabelecimento cadastrado
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Comece com o nome do seu negócio — você completa o resto depois.
        </p>
        <Button asChild className="mt-6 min-h-[44px] rounded-xl">
          <Link href="/estabelecimentos/novo">Novo estabelecimento</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3 md:hidden" data-component="EstablishmentListCards">
      {establishments.map((establishment) => {
        const editorHref = buildEditorHref(establishment);
        const categoryLabel = formatEstablishmentTaxonomyLabel({
          categoryName: establishment.categoryName,
          subcategoryName: establishment.subcategoryName,
          category: establishment.category,
        });

        return (
          <article
            key={establishment.id}
            className={cn(
              'rounded-2xl border border-border/80 bg-card p-4 shadow-sm',
              !establishment.isComplete && 'border-accent-muted/60 bg-accent-muted/10',
            )}
          >
            <Link href={editorHref} className="block">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-foreground">{establishment.name}</h3>
                    <CompletionStatusBadge isComplete={establishment.isComplete} />
                  </div>
                  {categoryLabel ? (
                    <p className="text-sm text-muted-foreground">{categoryLabel}</p>
                  ) : null}
                  {establishment.addressSummary ? (
                    <p className="text-xs text-muted-foreground">
                      {establishment.addressSummary}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    {establishment.isActive ? (
                      <Badge variant="success" className="rounded-full px-2.5 py-0.5">
                        Ativo
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="rounded-full px-2.5 py-0.5">
                        Inativo
                      </Badge>
                    )}
                    {!establishment.isComplete ? (
                      <span className="text-xs font-medium text-accent-foreground">
                        Próximo: {buildResumeLabel(establishment)}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-end gap-1 text-sm font-semibold text-primary">
                {establishment.isComplete ? (
                  <>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    Editar
                  </>
                ) : (
                  <>
                    Continuar cadastro
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </div>
            </Link>

            {establishment.isActive ? (
              <div className="mt-3 flex justify-end border-t border-border/60 pt-3">
                <EstablishmentDeactivateButton
                  establishmentId={establishment.id}
                  establishmentName={establishment.name}
                  variant="text"
                />
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
