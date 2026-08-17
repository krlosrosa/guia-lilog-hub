import { Alert, AlertDescription } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/ui/card';
import type { GuideAssistantDebugDto } from '~/features/guide-assistant/guide-assistant.types';

type GuideAssistantDebugPanelProps = {
  debug: GuideAssistantDebugDto | null;
};

function formatScore(value: number): string {
  return value.toFixed(3);
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function SignalRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between gap-2">
      <dt>{label}</dt>
      <dd className="font-mono text-foreground">{formatScore(value)}</dd>
    </div>
  );
}

export function GuideAssistantDebugPanel({ debug }: GuideAssistantDebugPanelProps) {
  if (!debug) {
    return (
      <aside
        aria-label="Painel de debug do assistente"
        className="lg:w-80 lg:shrink-0"
      >
        <Card
          data-component="GuideAssistantDebugPanel"
          data-testid="guide-assistant-debug-panel"
          className="sticky top-24"
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Debug da busca</CardTitle>
            <CardDescription className="text-xs">
              Envie uma mensagem para ver intenção, scoring e parâmetros efetivos.
            </CardDescription>
          </CardHeader>
        </Card>
      </aside>
    );
  }

  const showEmptyIndexWarning = debug.candidatesEvaluated === 0;

  return (
    <aside
      aria-label="Painel de debug do assistente"
      className="lg:w-80 lg:shrink-0"
    >
      <Card
        data-component="GuideAssistantDebugPanel"
        data-testid="guide-assistant-debug-panel"
        className="sticky top-24"
      >
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Debug da busca</CardTitle>
          <CardDescription className="text-xs">
            Visível só no admin. O cliente vê apenas a mensagem conversacional.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 text-xs">
          <dl className="space-y-2 text-muted-foreground">
            <div className="flex justify-between gap-2">
              <dt>Intenção</dt>
              <dd className="font-medium text-foreground">{debug.intent}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Usou IA</dt>
              <dd className="font-medium text-foreground">
                {debug.usedLlm ? 'Sim' : 'Não'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Consulta efetiva</dt>
              <dd
                className="max-w-[55%] text-right font-medium text-foreground"
                title={debug.effectiveQuery}
              >
                {debug.effectiveQuery}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Candidatos avaliados</dt>
              <dd className="font-medium text-foreground">
                {debug.candidatesEvaluated}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Similaridade mínima</dt>
              <dd className="font-medium text-foreground">
                {formatScore(debug.minSimilarity)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Limite de candidatos</dt>
              <dd className="font-medium text-foreground">
                {debug.candidateLimit}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Gate vitrine billing</dt>
              <dd className="font-medium text-foreground">
                {debug.billingVitrineGateEnabled ? 'Ativo' : 'Inativo'}
              </dd>
            </div>
          </dl>

          <div className="space-y-1.5 border-t border-border pt-3">
            <p className="font-medium text-foreground">Pesos efetivos</p>
            <dl className="space-y-1 text-muted-foreground">
              <div className="flex justify-between gap-2">
                <dt>Similaridade</dt>
                <dd>{formatPercent(debug.weights.similarity)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Avaliação</dt>
                <dd>{formatPercent(debug.weights.rating)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Proximidade</dt>
                <dd>{formatPercent(debug.weights.proximity)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Aberto agora</dt>
                <dd>{formatPercent(debug.weights.openNow)}</dd>
              </div>
            </dl>
          </div>

          {debug.items.length > 0 ? (
            <div className="space-y-3 border-t border-border pt-3">
              <p className="font-medium text-foreground">Scoring por sugestão</p>
              {debug.items.map((item) => (
                <details
                  key={item.establishmentId}
                  className="rounded-lg border border-border bg-muted/30 p-2.5"
                >
                  <summary className="cursor-pointer list-none font-mono text-[11px] text-muted-foreground [&::-webkit-details-marker]:hidden">
                    <span className="font-medium text-foreground">
                      {item.establishmentId}
                    </span>
                    <span className="ml-2">
                      score {formatScore(item.score)} · sim{' '}
                      {formatScore(item.similarity)}
                    </span>
                  </summary>
                  <dl className="mt-2 space-y-1 text-muted-foreground">
                    <SignalRow label="Similaridade" value={item.signals.similarity} />
                    <SignalRow label="Avaliação" value={item.signals.rating} />
                    <SignalRow label="Proximidade" value={item.signals.proximity} />
                    <SignalRow label="Aberto agora" value={item.signals.openNow} />
                    <SignalRow
                      label="Completude"
                      value={item.signals.completeness}
                    />
                  </dl>
                </details>
              ))}
            </div>
          ) : null}

          {debug.categorySuggestions && debug.categorySuggestions.length > 0 ? (
            <div className="space-y-2 border-t border-border pt-3">
              <p className="font-medium text-foreground">Categorias sugeridas</p>
              <div className="flex flex-wrap gap-1.5">
                {debug.categorySuggestions.map((category) => (
                  <Badge key={category.categoryId} variant="secondary">
                    {category.name} ({category.establishmentCount})
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}

          <div className="space-y-2 border-t border-border pt-3">
            <p className="font-medium text-foreground">Avisos de leitura</p>
            {showEmptyIndexWarning ? (
              <Alert>
                <AlertDescription className="text-xs">
                  Nenhum candidato foi avaliado — provável índice semântico vazio.
                  Execute o backfill de embeddings antes de calibrar.
                </AlertDescription>
              </Alert>
            ) : null}
            <p className="text-muted-foreground">
              O sinal de proximidade permanece 0 nesta entrega porque o harness não
              envia origem geográfica.
            </p>
            <p className="text-muted-foreground">
              O sinal &quot;aberto agora&quot; varia com o horário da execução — a
              ordem pode mudar entre testes.
            </p>
          </div>
        </CardContent>
      </Card>
    </aside>
  );
}
