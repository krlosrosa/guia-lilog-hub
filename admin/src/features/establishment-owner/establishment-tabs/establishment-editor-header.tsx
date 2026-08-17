'use client';

import { CheckCircle2, ExternalLink } from 'lucide-react';
import Link from 'next/link';

import { CompletionStatusBadge } from '~/features/establishment-owner/completion-status-badge';
import type { EstablishmentDetailDto } from '~/features/establishment-owner/establishment.types';
import { getEstablishmentTabProgress } from '~/features/establishment-owner/establishment-tabs/establishment-editor.helpers';
import type { EstablishmentTabGroupId } from '~/features/establishment-owner/establishment-tabs/establishment-tabs.types';
import { ESTABLISHMENT_TAB_GROUP_META } from '~/features/establishment-owner/establishment-tabs/establishment-tabs.types';

type EstablishmentEditorHeaderProps = {
  establishment: EstablishmentDetailDto;
  activeTabId: EstablishmentTabGroupId;
  publicPreviewUrl?: string | null;
  variant?: 'top' | 'step';
};

export function EstablishmentEditorHeader({
  establishment,
  activeTabId,
  publicPreviewUrl = null,
  variant = 'top',
}: EstablishmentEditorHeaderProps) {
  const tabMeta = ESTABLISHMENT_TAB_GROUP_META[activeTabId];
  const { current, total } = getEstablishmentTabProgress(activeTabId);

  if (variant === 'top') {
    return (
      <header className="establishment-wizard-top-header">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {establishment.isComplete
              ? 'Gerenciar estabelecimento'
              : 'Completar cadastro'}
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-primary sm:text-2xl">
            {establishment.name}
          </h1>
        </div>
        <CompletionStatusBadge isComplete={establishment.isComplete} />
      </header>
    );
  }

  return (
    <header className="establishment-wizard-step-header tabpanel-enter">
      <p className="text-sm font-medium text-muted-foreground">
        Passo {current} de {total}
      </p>
      <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
        {tabMeta.title}
      </h2>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {establishment.isComplete
          ? 'Revise e atualize estas informações quando precisar.'
          : tabMeta.description}
      </p>

      {establishment.isComplete ? (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[var(--color-success-default)]/20 bg-[var(--color-success-surface)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-success-default)]"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-foreground">
                Cadastro completo — seu negócio pode aparecer no guia
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Revise cada passo sempre que atualizar horários ou contato.
              </p>
            </div>
          </div>
          {publicPreviewUrl ? (
            <Link
              href={publicPreviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--color-success-default)]/30 bg-white px-4 text-sm font-semibold text-[var(--color-success-default)] transition-colors hover:bg-white/80"
            >
              Ver no guia
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
