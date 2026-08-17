'use client';

import { useQuery } from '@tanstack/react-query';
import { Zap } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState, useTransition, type FormEvent } from 'react';

import {
  getCollectionRun,
  startCinemaCollection,
} from '~/actions/cinema-agenda/cinema-agenda.actions';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  CINEMA_COLLECTION_AI_UNAVAILABLE_REASON,
  CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
} from '~/features/cinema-agenda/cinema-agenda-reason-messages';
import { CollectionErrorAlert } from '~/features/cinema-agenda/components/collection-error-alert';
import { CollectionProgressPanel } from '~/features/cinema-agenda/components/collection-progress-panel';
import { CollectionQuotaBadge } from '~/features/cinema-agenda/components/collection-quota-badge';
import { RecollectionConfirmDialog } from '~/features/cinema-agenda/components/recollection-confirm-dialog';
import type { CollectionRunDto } from '~/features/cinema-agenda/cinema-agenda.types';
import {
  REPLACE_SEARCH_PARAM,
  RUN_SEARCH_PARAM,
} from '~/features/cinema-agenda/cinema-agenda.types';
import { formatWeekRangeLabel } from '~/features/cinema-agenda/cinema-week.util';
import {
  buildCinemaAgendaQueryString,
} from '~/features/cinema-agenda/load-cinema-agenda-context';
import { track } from '~/lib/analytics/track';
import { cn } from '~/lib/utils';

import { mapFailureReasonToVariant } from './collection-error-alert';

type CollectionUrlFormProps = {
  cityId: string;
  cinemaId: string;
  cinemaName: string;
  weekStart: string;
  savedProgrammingUrl?: string | null;
  quotaUsed: number;
  quotaLimit: number;
  hasHumanEdits: boolean;
  humanEditCount: number;
  existingSessionsCount: number;
  initialRunId?: string | null;
};

type CollectionPhase = 'idle' | 'collecting' | 'error';

export function CollectionUrlForm({
  cityId,
  cinemaId,
  cinemaName,
  weekStart,
  savedProgrammingUrl = null,
  quotaUsed,
  quotaLimit,
  hasHumanEdits,
  humanEditCount,
  existingSessionsCount,
  initialRunId = null,
}: CollectionUrlFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const hasSavedProgrammingUrl = Boolean(savedProgrammingUrl?.trim());
  const [sourceUrl, setSourceUrl] = useState(savedProgrammingUrl?.trim() ?? '');
  const [phase, setPhase] = useState<CollectionPhase>(
    initialRunId ? 'collecting' : 'idle',
  );
  const [runId, setRunId] = useState<string | null>(initialRunId);
  const [errorVariant, setErrorVariant] = useState<
    ReturnType<typeof mapFailureReasonToVariant>
  >(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [recoletaConfirmed, setRecoletaConfirmed] = useState(false);
  const processedTerminalRunRef = useRef<string | null>(null);
  const quotaReached = quotaUsed >= quotaLimit;
  const manualHref = `/agenda-cinema/${cinemaId}/revisao?${buildCinemaAgendaQueryString(cityId, weekStart)}`;


  const handleTerminalRun = useCallback(
    (run: CollectionRunDto) => {
      if (run.status === 'SUCCEEDED') {
        track('franchisee_cinema_collection_completed', {
          collection_result: 'succeeded',
          ...(run.extractionLayer
            ? { extraction_layer: run.extractionLayer }
            : {}),
        });

        const params = new URLSearchParams(
          buildCinemaAgendaQueryString(cityId, weekStart),
        );
        params.set(RUN_SEARCH_PARAM, run.id);
        if (recoletaConfirmed) {
          params.set(REPLACE_SEARCH_PARAM, '1');
        }

        router.push(`/agenda-cinema/${cinemaId}/revisao?${params.toString()}`);
        return;
      }

      if (run.status === 'FAILED') {
        track('franchisee_cinema_collection_completed', {
          collection_result: 'failed',
        });
        setErrorVariant(
          mapFailureReasonToVariant(run.failureReason) ??
            CINEMA_COLLECTION_AI_UNAVAILABLE_REASON,
        );
        setPhase('error');
        setRunId(null);
        router.replace(
          `/agenda-cinema/${cinemaId}/coletar?${buildCinemaAgendaQueryString(cityId, weekStart)}`,
        );
      }
    },
    [cityId, cinemaId, recoletaConfirmed, router, weekStart],
  );

  useQuery({
    queryKey: ['cinema-collection-run', runId, cityId],
    queryFn: () =>
      getCollectionRun({
        cityId,
        runId: runId!,
      }),
    enabled: phase === 'collecting' && Boolean(runId),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval: (current) => {
      const run = current.state.data;
      const status = run?.status;
      if (status === 'PENDING' || status === 'RUNNING') {
        return 2500;
      }
      if (
        run &&
        (status === 'SUCCEEDED' || status === 'FAILED') &&
        processedTerminalRunRef.current !== run.id
      ) {
        processedTerminalRunRef.current = run.id;
        queueMicrotask(() => handleTerminalRun(run));
      }
      return false;
    },
  });

  const beginCollection = (url: string, options?: { forceAi?: boolean }) => {
    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      return;
    }

    setErrorVariant(null);
    setPhase('collecting');

    startTransition(async () => {
      track('franchisee_cinema_collection_started', {
        ...(options?.forceAi ? { force_ai: true } : {}),
      });

      const result = await startCinemaCollection({
        cityId,
        cinemaId,
        weekStart,
        ...(hasSavedProgrammingUrl && trimmedUrl === savedProgrammingUrl?.trim()
          ? {}
          : { sourceUrl: trimmedUrl }),
        ...(options?.forceAi ? { forceAi: true } : {}),
      });

      if (!result.ok) {
        if (result.error.reason === CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON) {
          setErrorVariant(CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON);
        } else {
          setErrorVariant(CINEMA_COLLECTION_AI_UNAVAILABLE_REASON);
        }
        setPhase('error');
        return;
      }

      setRunId(result.data.runId);
      const params = new URLSearchParams(
        buildCinemaAgendaQueryString(cityId, weekStart),
      );
      params.set(RUN_SEARCH_PARAM, result.data.runId);
      router.replace(`/agenda-cinema/${cinemaId}/coletar?${params.toString()}`);
    });
  };

  const effectiveSourceUrl =
    savedProgrammingUrl?.trim() || sourceUrl.trim();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = (hasSavedProgrammingUrl ? savedProgrammingUrl : sourceUrl)?.trim();
    if (!trimmed || quotaReached || pending) {
      return;
    }

    if (hasHumanEdits && !recoletaConfirmed) {
      setDialogOpen(true);
      return;
    }

    beginCollection(trimmed);
  };

  const handleDialogConfirm = () => {
    setRecoletaConfirmed(true);
    setDialogOpen(false);
    beginCollection(effectiveSourceUrl);
  };

  if (phase === 'collecting') {
    return <CollectionProgressPanel />;
  }

  if (phase === 'error' && errorVariant) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-sm text-muted-foreground">
            Semana de {formatWeekRangeLabel(weekStart)}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">
            Coletar programação
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Cinema: <strong className="text-foreground">{cinemaName}</strong>
          </p>
        </div>
        <CollectionErrorAlert
          variant={errorVariant}
          sourceUrl={sourceUrl}
          weekStart={weekStart}
          cityId={cityId}
          cinemaId={cinemaId}
          quotaUsed={quotaUsed}
          quotaLimit={quotaLimit}
          onRetry={() => {
            setPhase('idle');
            setErrorVariant(null);
            setRunId(null);
            router.replace(
              `/agenda-cinema/${cinemaId}/coletar?${buildCinemaAgendaQueryString(cityId, weekStart)}`,
            );
          }}
        />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">
              Semana de {formatWeekRangeLabel(weekStart)}
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">
              Coletar programação
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Cinema: <strong className="text-foreground">{cinemaName}</strong>
            </p>
          </div>
          <CollectionQuotaBadge used={quotaUsed} limit={quotaLimit} />
        </div>

        {quotaReached ? (
          <CollectionErrorAlert
            variant={CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON}
            weekStart={weekStart}
            cityId={cityId}
            cinemaId={cinemaId}
            quotaUsed={quotaUsed}
            quotaLimit={quotaLimit}
          />
        ) : null}

        <Card
          data-component="CollectionUrlForm"
          className={cn(quotaReached && 'opacity-60')}
        >
          <CardContent className="space-y-4 p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              {hasSavedProgrammingUrl ? (
                <div className="space-y-2">
                  <Label htmlFor="collection-saved-url">
                    Link salvo no cadastro
                  </Label>
                  <Input
                    id="collection-saved-url"
                    type="url"
                    value={savedProgrammingUrl ?? ''}
                    readOnly
                    className="min-h-[44px] font-mono text-sm"
                    data-testid="collection-saved-programming-url"
                  />
                  <p className="text-xs text-muted-foreground">
                    A coleta usará automaticamente este link do AdoroCinema.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="collection-source-url">
                    URL da programação
                  </Label>
                  <Input
                    id="collection-source-url"
                    type="url"
                    inputMode="url"
                    autoComplete="url"
                    placeholder="https://www.adorocinema.com/programacao/cinema-F0889/"
                    value={sourceUrl}
                    onChange={(event) => setSourceUrl(event.target.value)}
                    disabled={quotaReached || pending}
                    className="min-h-[44px] font-mono text-sm"
                  />
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  type="submit"
                  className="min-h-[44px]"
                  disabled={quotaReached || pending || !effectiveSourceUrl}
                >
                  <Zap className="mr-2 h-4 w-4" aria-hidden="true" />
                  Coletar
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="min-h-[44px]"
                >
                  <Link href={manualHref}>Cadastrar manualmente</Link>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <section className="rounded-xl border border-border bg-muted/40 p-5">
          <h3 className="text-sm font-semibold">O que será extraído</h3>
          <ul className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
            <li>Título, sinopse, duração, classificação</li>
            <li>Horários por dia (seg–dom)</li>
            <li>Sala, formato (2D/3D, dublado/legendado)</li>
            <li>Preço inteira/meia e link de compra</li>
            <li>Pôster (baixado para o guia)</li>
            <li>Campos ausentes ficam vazios — nunca inventados</li>
          </ul>
        </section>
      </div>

      <RecollectionConfirmDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        humanEditCount={humanEditCount}
        sessionsCount={existingSessionsCount}
        onConfirm={handleDialogConfirm}
        pending={pending}
      />
    </>
  );
}
