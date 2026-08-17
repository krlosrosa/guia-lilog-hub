'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

import {
  buildEstablishmentEditorHref,
  resumeHintToTabId,
} from '~/features/establishment-owner/establishment-tabs/establishment-tabs.helpers';
import { ESTABLISHMENT_TAB_GROUP_META } from '~/features/establishment-owner/establishment-tabs/establishment-tabs.types';
import type { EstablishmentListItemDto } from '~/features/establishment-owner/establishment.types';

type EstablishmentResumeCardsProps = {
  establishments: EstablishmentListItemDto[];
};

export function EstablishmentResumeCards({
  establishments,
}: EstablishmentResumeCardsProps) {
  const incomplete = establishments.filter((item) => !item.isComplete);

  if (incomplete.length === 0) {
    return null;
  }

  return (
    <section aria-label="Cadastros para retomar" className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-foreground">
          Retome de onde parou
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Complete os cadastros pendentes para publicar no guia da cidade.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {incomplete.map((establishment) => {
          const tabId = resumeHintToTabId(establishment.resumeGroupHint);
          const tabTitle = ESTABLISHMENT_TAB_GROUP_META[tabId].title;

          return (
            <Link
              key={establishment.id}
              href={buildEstablishmentEditorHref(establishment.id, tabId)}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-accent-muted bg-accent-muted/35 px-4 py-4 transition-colors hover:bg-accent-muted/55"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground">
                  {establishment.name}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Próxima etapa: {tabTitle}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary">
                Continuar
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
