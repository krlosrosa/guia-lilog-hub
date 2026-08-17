'use client';

import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import type { ProposedTemplateDto } from '~/features/cinema-agenda/cinema-agenda.types';

type ProposedTemplateBannerProps = {
  proposed: ProposedTemplateDto;
  pending: boolean;
  errorMessage: string | null;
  onApprove: () => void;
  onReject: () => void;
};

function formatConfidence(score: number): string {
  return `${Math.round(score * 100)}%`;
}

export function ProposedTemplateBanner({
  proposed,
  pending,
  errorMessage,
  onApprove,
  onReject,
}: ProposedTemplateBannerProps) {
  return (
    <Alert
      role="status"
      data-testid="proposed-template-banner"
      className="border-[var(--color-info-foreground)]/30 bg-[var(--color-info-surface)] text-[var(--color-info-foreground)]"
    >
      <AlertTitle>Padrão candidato encontrado</AlertTitle>
      <AlertDescription className="space-y-3">
        <p>
          A IA identificou um padrão de extração para este cinema com confiança
          de {formatConfidence(proposed.selfCheckScore)} ({proposed.filmsCount}{' '}
          filme{proposed.filmsCount === 1 ? '' : 's'} · {proposed.sessionsCount}{' '}
          sessão{proposed.sessionsCount === 1 ? '' : 'ões'}). Revise a
          programação abaixo e aprove o padrão para reutilizá-lo nas próximas
          coletas sem consumir cota de IA.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            className="min-h-[44px]"
            disabled={pending}
            onClick={onApprove}
          >
            Aprovar padrão
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] border-[var(--color-info-foreground)]/40 bg-background text-foreground hover:bg-background/90"
            disabled={pending}
            onClick={onReject}
          >
            Rejeitar padrão
          </Button>
        </div>
        {errorMessage ? (
          <p className="text-sm text-destructive">{errorMessage}</p>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}
