'use client';

import { useState, useTransition } from 'react';

import { refinePostContent } from '~/actions/marketing-campaigns.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Badge } from '~/components/ui/badge';
import { track } from '~/lib/analytics/track';

const QUICK_PROMPTS = [
  'Deixe o tom mais informal',
  'Encurte a legenda',
  'Destaque a promoção',
  'Adicione senso de urgência',
] as const;

type MarketingRefinementPanelProps = {
  postId: string;
  agentKey: string;
  versions: Array<{ version: number; payload: Record<string, unknown> }>;
  onRefined?: () => void;
};

export function MarketingRefinementPanel({
  postId,
  agentKey,
  versions,
  onRefined,
}: MarketingRefinementPanelProps) {
  const [instruction, setInstruction] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      setError('Descreva o ajuste desejado.');
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await refinePostContent({
        postId,
        instruction: trimmed,
      });

      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      track('franchisee_content_refined', { agent_key: agentKey });
      setInstruction('');
      onRefined?.();
    });
  };

  return (
    <section
      aria-labelledby="refinement-heading"
      data-testid="marketing-refinement-panel"
      className="space-y-4 rounded-xl border border-border bg-card p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="refinement-heading" className="text-lg font-semibold">
          Refinar conteúdo
        </h2>
        <Badge variant="secondary">v{versions.at(-1)?.version ?? 1}</Badge>
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        className="max-h-48 space-y-2 overflow-y-auto rounded-lg bg-muted/40 p-3 text-sm"
      >
        {versions.length === 0 ? (
          <p className="text-muted-foreground">Nenhuma versão anterior.</p>
        ) : (
          versions.map((version) => (
            <p key={version.version}>
              Versão {version.version} salva
            </p>
          ))
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <Button
            key={prompt}
            type="button"
            variant="outline"
            size="sm"
            className="min-h-[44px]"
            disabled={isPending}
            onClick={() => submit(prompt)}
          >
            {prompt}
          </Button>
        ))}
      </div>

      <div className="space-y-2">
        <label htmlFor="refinement-instruction" className="text-sm font-medium">
          Instrução de ajuste
        </label>
        <textarea
          id="refinement-instruction"
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          rows={4}
          maxLength={2000}
          className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="Ex.: use tom mais próximo e inclua call-to-action no final"
        />
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Button
        type="button"
        className="min-h-[44px]"
        disabled={isPending}
        onClick={() => submit(instruction)}
      >
        {isPending ? 'Gerando nova versão…' : 'Aplicar ajuste'}
      </Button>
    </section>
  );
}
