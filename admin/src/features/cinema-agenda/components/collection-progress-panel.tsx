'use client';

import { Loader2 } from 'lucide-react';

import { cn } from '~/lib/utils';

type CollectionProgressPanelProps = {
  className?: string;
};

export function CollectionProgressPanel({
  className,
}: CollectionProgressPanelProps) {
  return (
    <section
      data-component="CollectionProgressPanel"
      data-testid="collection-progress-panel"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Coleta em andamento"
      className={cn(
        'mx-auto w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm',
        className,
      )}
    >
      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-info-surface)]">
        <Loader2
          className="h-8 w-8 animate-spin text-[var(--color-info-default)] motion-reduce:animate-none"
          aria-hidden="true"
        />
      </div>
      <h2 className="text-xl font-semibold">Extraindo programação…</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Lendo a página e identificando filmes e sessões da semana.
      </p>

      <div className="mt-6 space-y-2 text-left text-sm">
        <div className="flex items-center gap-3 text-muted-foreground">
          <span
            className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-success-default)] text-xs text-white"
            aria-hidden="true"
          >
            ✓
          </span>
          <span>Página acessada</span>
        </div>
        <div className="flex items-center gap-3 font-medium">
          <span
            className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-info-default)] text-xs text-white"
            aria-hidden="true"
          >
            …
          </span>
          <span>Analisando conteúdo com IA</span>
        </div>
        <div className="flex items-center gap-3 text-muted-foreground">
          <span
            className="flex h-5 w-5 items-center justify-center rounded-full border border-border text-xs"
            aria-hidden="true"
          >
            3
          </span>
          <span>Baixando pôsteres</span>
        </div>
      </div>

      <div
        className="mt-6 h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={45}
        aria-label="Progresso da coleta"
      >
        <div
          className="motion-reduce:animate-none h-full w-[45%] animate-pulse rounded-full bg-primary"
          style={{ animationDuration: '1.5s' }}
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Isso pode levar até um minuto
      </p>
    </section>
  );
}
