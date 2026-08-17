'use client';

import { AlertTriangle } from 'lucide-react';

import { Button } from '~/components/ui/button';

type PostAiErrorStateProps = {
  onRetry?: () => void;
  isRetrying?: boolean;
};

export function PostAiErrorState({
  onRetry,
  isRetrying = false,
}: PostAiErrorStateProps) {
  return (
    <div
      className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center"
      role="alert"
      aria-live="assertive"
      data-component="PostAiErrorState"
      data-testid="post-ai-error-state"
    >
      <AlertTriangle className="mx-auto h-10 w-10 text-destructive" aria-hidden="true" />
      <h3 className="mt-4 font-semibold text-destructive">
        Não foi possível gerar as imagens
      </h3>
      <p className="mt-2 text-sm text-destructive/90">
        O serviço de geração por IA está temporariamente indisponível. Seu texto foi
        salvo — você pode tentar novamente em instantes.
      </p>
      {onRetry ? (
        <Button
          type="button"
          className="mt-6 min-h-[44px]"
          onClick={onRetry}
          disabled={isRetrying}
        >
          {isRetrying ? 'Tentando novamente…' : 'Tentar gerar imagens novamente'}
        </Button>
      ) : null}
    </div>
  );
}
