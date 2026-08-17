'use client';

import type { EstablishmentDetailDto } from '~/features/establishment-owner/establishment.types';

import {
  buildMissingMandatorySummary,
  computeMandatoryProgressPercent,
  countMandatoryCompletion,
  MANDATORY_COMPLETION_TOTAL,
} from './establishment-tabs.helpers';

type CompletionProgressBarProps = {
  establishment: EstablishmentDetailDto;
  variant?: 'default' | 'compact';
};

export function CompletionProgressBar({
  establishment,
  variant = 'default',
}: CompletionProgressBarProps) {
  const filledCount = countMandatoryCompletion(establishment);
  const percent = computeMandatoryProgressPercent(establishment);
  const summary = buildMissingMandatorySummary(establishment);

  if (variant === 'compact') {
    return (
      <div
        className="establishment-wizard-mandatory-progress"
        data-component="CompletionProgressBar"
        aria-live="polite"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <p className="font-semibold text-foreground">Obrigatórios</p>
          <p className="text-muted-foreground">
            {filledCount}/{MANDATORY_COMPLETION_TOTAL}
          </p>
        </div>
        <div
          className="progress-track mt-2"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progresso do cadastro obrigatório: ${percent}%`}
        >
          <div className="progress-fill" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{summary}</p>
      </div>
    );
  }

  return (
    <div
      className="rounded-xl border border-border/70 bg-muted/20 p-4 sm:p-5"
      data-component="CompletionProgressBar"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="font-semibold text-foreground">
          {filledCount} de {MANDATORY_COMPLETION_TOTAL} informações obrigatórias
          preenchidas
        </p>
        <p className="text-muted-foreground">{summary}</p>
      </div>
      <div
        className="progress-track mt-2"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Progresso do cadastro obrigatório: ${percent}%`}
      >
        <div className="progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
