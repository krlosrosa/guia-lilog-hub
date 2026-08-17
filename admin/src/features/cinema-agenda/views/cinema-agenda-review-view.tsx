'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';

import {
  saveWeeklyAgenda,
  setAgendaStatus,
  startCinemaCollection,
  approveProposedTemplate,
  rejectProposedTemplate,
} from '~/actions/cinema-agenda/cinema-agenda.actions';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { CinemaAgendaShell } from '~/features/cinema-agenda/components/cinema-agenda-shell';
import {
  FilmReviewCard,
  type EditableFilmState,
} from '~/features/cinema-agenda/components/film-review-card';
import {
  sessionRowFromDto,
  sessionRowToSaveInput,
} from '~/features/cinema-agenda/components/film-session-grid';
import { RecollectionConfirmDialog } from '~/features/cinema-agenda/components/recollection-confirm-dialog';
import { ExtractionLayerBadge } from '~/features/cinema-agenda/components/extraction-layer-badge';
import { ForceAiRecollectionDialog } from '~/features/cinema-agenda/components/force-ai-recollection-dialog';
import { ProposedTemplateBanner } from '~/features/cinema-agenda/components/proposed-template-banner';
import { AgendaStatusBadge } from '~/features/cinema-agenda/components/agenda-status-badge';
import type {
  CinemaAgendaFilmDto,
  CinemaReviewPageData,
  ProposedTemplateDto,
} from '~/features/cinema-agenda/cinema-agenda.types';
import { countHumanEdits, normalizeHttpUrlForSave } from '~/features/cinema-agenda/cinema-agenda.helpers';
import {
  CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON,
  CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
} from '~/features/cinema-agenda/cinema-agenda-reason-messages';
import {
  formatCollectionTimestamp,
  formatWeekRangeLabel,
  weekEndFromStart,
} from '~/features/cinema-agenda/cinema-week.util';
import { buildCinemaAgendaQueryString } from '~/features/cinema-agenda/load-cinema-agenda-context';
import { track } from '~/lib/analytics/track';
import { RUN_SEARCH_PARAM } from '~/features/cinema-agenda/cinema-agenda.types';

type CinemaAgendaReviewViewProps = CinemaReviewPageData;

let localIdCounter = 0;
function nextLocalId(prefix: string): string {
  localIdCounter += 1;
  return `${prefix}-${localIdCounter}`;
}

function filmFromDto(
  film: CinemaAgendaFilmDto & { posterPublicUrl?: string | null },
): EditableFilmState {
  const filmLocalId = nextLocalId('film');
  return {
    localId: filmLocalId,
    title: film.title,
    synopsis: film.synopsis ?? '',
    durationMinutes:
      film.durationMinutes !== null && film.durationMinutes !== undefined
        ? String(film.durationMinutes)
        : '',
    ageRating: film.ageRating ?? '',
    ticketUrl: film.ticketUrl ?? '',
    posterKey: film.posterKey,
    posterSourceUrl: film.posterSourceUrl,
    posterPublicUrl: film.posterPublicUrl ?? null,
    fieldSources: film.fieldSources,
    editedFields: {},
    sessions: film.sessions.map((session) =>
      sessionRowFromDto(session, nextLocalId('session')),
    ),
  };
}

function createEmptyFilm(weekStart: string): EditableFilmState {
  const filmLocalId = nextLocalId('film');
  return {
    localId: filmLocalId,
    title: '',
    synopsis: '',
    durationMinutes: '',
    ageRating: '',
    ticketUrl: '',
    posterKey: null,
    posterSourceUrl: null,
    posterPublicUrl: null,
    fieldSources: {},
    editedFields: {},
    sessions: [
      sessionRowFromDto(
        {
          sessionDate: weekStart,
          startTime: '19:00',
          room: null,
          format: null,
          priceFullCents: null,
          priceHalfCents: null,
          fieldSources: {},
        },
        nextLocalId('session'),
      ),
    ],
  };
}

export function CinemaAgendaReviewView({
  cityId,
  cityLabel,
  invalidCityFallback,
  cities,
  weekStart,
  cinemaId,
  cinemaName,
  agenda: initialAgenda,
  initialFilms,
  collectionRunId,
  replaceConfirmed: initialReplaceConfirmed,
  sourceUrl,
  extractionLayer,
  templateVersion,
  forceAi,
  showDegradationWarning,
  previousWeekFilmsCount,
  quotaUsed,
  quotaLimit,
  collectionSummary,
  proposedTemplate: initialProposedTemplate,
}: CinemaAgendaReviewViewProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [proposedTemplate, setProposedTemplate] = useState<ProposedTemplateDto | null>(
    initialProposedTemplate,
  );
  const [proposedTemplateError, setProposedTemplateError] = useState<string | null>(
    null,
  );
  const [films, setFilms] = useState<EditableFilmState[]>(() =>
    initialFilms.length > 0
      ? initialFilms.map(filmFromDto)
      : [createEmptyFilm(weekStart)],
  );
  const [agendaId, setAgendaId] = useState<string | null>(
    initialAgenda?.id ?? null,
  );
  const [agendaStatus, setAgendaStatusState] = useState<
    'DRAFT' | 'FINALIZED' | 'NONE'
  >(initialAgenda?.status ?? 'NONE');
  const [dirty, setDirty] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [replaceDialogOpen, setReplaceDialogOpen] = useState(false);
  const [replaceConfirmed, setReplaceConfirmed] = useState(
    initialReplaceConfirmed,
  );
  const [pendingSaveMode, setPendingSaveMode] = useState<
    'save' | 'finalize' | null
  >(null);
  const [forceAiDialogOpen, setForceAiDialogOpen] = useState(false);
  const [recollectError, setRecollectError] = useState<string | null>(null);

  const sessionsCount = useMemo(
    () => films.reduce((total, film) => total + film.sessions.length, 0),
    [films],
  );

  const markDirty = () => setDirty(true);

  const updateFilm = (
    localId: string,
    field: keyof Omit<
      EditableFilmState,
      'localId' | 'fieldSources' | 'editedFields' | 'sessions' | 'posterPublicUrl'
    >,
    value: string,
  ) => {
    markDirty();
    setFilms((current) =>
      current.map((film) =>
        film.localId === localId
          ? {
              ...film,
              [field]: value,
              editedFields: { ...film.editedFields, [field]: true },
            }
          : film,
      ),
    );
  };

  const updateSession = (
    sessionLocalId: string,
    field: keyof Omit<
      EditableFilmState['sessions'][number],
      'localId' | 'fieldSources' | 'editedFields'
    >,
    value: string,
  ) => {
    markDirty();
    setFilms((current) =>
      current.map((film) => ({
        ...film,
        sessions: film.sessions.map((session) =>
          session.localId === sessionLocalId
            ? {
                ...session,
                [field]: value,
                editedFields: { ...session.editedFields, [field]: true },
              }
            : session,
        ),
      })),
    );
  };

  const addFilm = () => {
    markDirty();
    setFilms((current) => [...current, createEmptyFilm(weekStart)]);
  };

  const removeFilm = (filmLocalId: string) => {
    markDirty();
    setFilms((current) =>
      current.length <= 1
        ? current
        : current.filter((film) => film.localId !== filmLocalId),
    );
  };

  const addSession = (filmLocalId: string) => {
    markDirty();
    setFilms((current) =>
      current.map((film) =>
        film.localId === filmLocalId
          ? {
              ...film,
              sessions: [
                ...film.sessions,
                sessionRowFromDto(
                  {
                    sessionDate: weekStart,
                    startTime: '19:00',
                    room: null,
                    format: null,
                    priceFullCents: null,
                    priceHalfCents: null,
                    fieldSources: {},
                  },
                  nextLocalId('session'),
                ),
              ],
            }
          : film,
      ),
    );
  };

  const removeSession = (filmLocalId: string, sessionLocalId: string) => {
    markDirty();
    setFilms((current) =>
      current.map((film) => {
        if (film.localId !== filmLocalId) {
          return film;
        }

        if (film.sessions.length <= 1) {
          return film;
        }

        return {
          ...film,
          sessions: film.sessions.filter(
            (session) => session.localId !== sessionLocalId,
          ),
        };
      }),
    );
  };

  const buildSavePayload = () => ({
    cityId,
    cinemaId,
    weekStart,
    collectionRunId: collectionRunId ?? undefined,
    replaceConfirmed: replaceConfirmed || undefined,
    films: films
      .filter((film) => film.title.trim())
      .map((film) => ({
        title: film.title.trim(),
        synopsis: film.synopsis.trim() || null,
        durationMinutes: film.durationMinutes.trim()
          ? Number.parseInt(film.durationMinutes, 10)
          : null,
        ageRating: film.ageRating.trim().slice(0, 32) || null,
        ticketUrl: normalizeHttpUrlForSave(film.ticketUrl),
        posterKey: film.posterKey,
        posterSourceUrl: normalizeHttpUrlForSave(film.posterSourceUrl),
        sessions: film.sessions.map(sessionRowToSaveInput),
      })),
  });

  const persistAgenda = (mode: 'save' | 'finalize') => {
    setErrorMessage(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const saveResult = await saveWeeklyAgenda(buildSavePayload());

      if (!saveResult.ok) {
        if (
          saveResult.error.reason === CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON
        ) {
          setPendingSaveMode(mode);
          setReplaceDialogOpen(true);
          return;
        }

        setErrorMessage(saveResult.error.message);
        return;
      }

      track('franchisee_cinema_agenda_saved', {});

      const savedAgenda = saveResult.data;
      setAgendaId(savedAgenda.id);
      setAgendaStatusState(savedAgenda.status);
      setDirty(false);
      setFilms(savedAgenda.films.map(filmFromDto));

      if (mode === 'finalize') {
        const finalizeResult = await setAgendaStatus({
          cityId,
          cinemaId,
          agendaId: savedAgenda.id,
          status: 'FINALIZED',
        });

        if (!finalizeResult.ok) {
          setErrorMessage(finalizeResult.error.message);
          return;
        }

        track('franchisee_cinema_agenda_finalized', {});
        setAgendaStatusState('FINALIZED');
        setSuccessMessage('Agenda finalizada com sucesso.');
        router.push(
          `/agenda-cinema?${buildCinemaAgendaQueryString(cityId, weekStart)}`,
        );
        return;
      }

      setSuccessMessage('Agenda salva como rascunho.');
    });
  };

  const handleReplaceConfirm = () => {
    setReplaceConfirmed(true);
    setReplaceDialogOpen(false);
    const mode = pendingSaveMode ?? 'save';
    setPendingSaveMode(null);

    startTransition(async () => {
      const saveResult = await saveWeeklyAgenda({
        ...buildSavePayload(),
        replaceConfirmed: true,
      });

      if (!saveResult.ok) {
        setErrorMessage(saveResult.error.message);
        return;
      }

      track('franchisee_cinema_agenda_saved', {});
      setAgendaId(saveResult.data.id);
      setAgendaStatusState(saveResult.data.status);
      setDirty(false);
      setFilms(saveResult.data.films.map(filmFromDto));

      if (mode === 'finalize') {
        const finalizeResult = await setAgendaStatus({
          cityId,
          cinemaId,
          agendaId: saveResult.data.id,
          status: 'FINALIZED',
        });

        if (!finalizeResult.ok) {
          setErrorMessage(finalizeResult.error.message);
          return;
        }

        track('franchisee_cinema_agenda_finalized', {});
        router.push(
          `/agenda-cinema?${buildCinemaAgendaQueryString(cityId, weekStart)}`,
        );
      } else {
        setSuccessMessage('Agenda substituída e salva como rascunho.');
      }
    });
  };

  const humanEditCount = countHumanEdits(initialAgenda);
  const existingSessionsCount =
    initialAgenda?.films.reduce(
      (total, film) => total + film.sessions.length,
      0,
    ) ?? 0;
  const canForceAiRecollect =
    Boolean(sourceUrl) &&
    showDegradationWarning &&
    quotaUsed < quotaLimit;

  const handleApproveProposedTemplate = () => {
    if (!proposedTemplate) {
      return;
    }

    setProposedTemplateError(null);
    startTransition(async () => {
      const result = await approveProposedTemplate({
        cityId,
        cinemaId,
        templateId: proposedTemplate.templateId,
      });

      if (!result.ok) {
        setProposedTemplateError(result.error.message);
        return;
      }

      track('franchisee_cinema_template_approved', {
        template_version: result.data.templateVersion,
        self_check_score: proposedTemplate.selfCheckScore,
      });
      setProposedTemplate(null);
      router.refresh();
    });
  };

  const handleRejectProposedTemplate = () => {
    if (!proposedTemplate) {
      return;
    }

    setProposedTemplateError(null);
    startTransition(async () => {
      const result = await rejectProposedTemplate({
        cityId,
        cinemaId,
        templateId: proposedTemplate.templateId,
      });

      if (!result.ok) {
        setProposedTemplateError(result.error.message);
        return;
      }

      track('franchisee_cinema_template_rejected', {
        template_version: proposedTemplate.version,
        self_check_score: proposedTemplate.selfCheckScore,
      });
      setProposedTemplate(null);
      router.refresh();
    });
  };

  const handleForceAiRecollect = () => {
    if (!sourceUrl) {
      return;
    }

    setRecollectError(null);
    startTransition(async () => {
      track('franchisee_cinema_collection_started', {
        extraction_layer: extractionLayer ?? 'unknown',
        force_ai: true,
      });

      const result = await startCinemaCollection({
        cityId,
        cinemaId,
        weekStart,
        sourceUrl,
        forceAi: true,
      });

      if (!result.ok) {
        if (result.error.reason === CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON) {
          setRecollectError(result.error.message);
        } else {
          setRecollectError(result.error.message);
        }
        return;
      }

      setForceAiDialogOpen(false);
      const params = new URLSearchParams(
        buildCinemaAgendaQueryString(cityId, weekStart),
      );
      params.set(RUN_SEARCH_PARAM, result.data.runId);
      router.push(`/agenda-cinema/${cinemaId}/coletar?${params.toString()}`);
    });
  };

  return (
    <CinemaAgendaShell
      cities={cities}
      activeCityId={cityId}
      invalidCityFallback={invalidCityFallback}
      weekStart={weekStart}
      breadcrumbCurrent={cinemaName}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">
              {formatWeekRangeLabel(weekStart)} · Segunda a domingo (
              {weekEndFromStart(weekStart)})
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">
              Revisar programação
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Escopo: {cityLabel}
              {collectionSummary ? (
                <>
                  {' '}
                  · {collectionSummary.filmsCount} filme
                  {collectionSummary.filmsCount === 1 ? '' : 's'} ·{' '}
                  {collectionSummary.sessionsCount} sessão
                  {collectionSummary.sessionsCount === 1 ? '' : 'ões'}
                  {collectionSummary.finishedAt
                    ? ` · coletado ${formatCollectionTimestamp(collectionSummary.finishedAt)}`
                    : null}
                </>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {extractionLayer ? (
              <ExtractionLayerBadge
                layer={extractionLayer}
                templateVersion={templateVersion}
                forceAi={forceAi}
              />
            ) : null}
            {dirty ? (
              <Badge className="rounded-full bg-[var(--color-warning-surface)] text-[10px] font-bold uppercase text-[var(--color-warning-foreground)] hover:bg-[var(--color-warning-surface)]">
                Rascunho · alterações não salvas
              </Badge>
            ) : (
              <AgendaStatusBadge
                status={agendaStatus === 'NONE' ? 'DRAFT' : agendaStatus}
              />
            )}
          </div>
        </div>

        {showDegradationWarning ? (
          <Alert
            role="status"
            className="border-[var(--color-warning-foreground)]/30 bg-[var(--color-warning-surface)] text-[var(--color-warning-foreground)]"
          >
            <AlertTitle>Possível mudança na página</AlertTitle>
            <AlertDescription className="space-y-3">
              <p>
                O template encontrou {collectionSummary?.filmsCount ?? films.length}{' '}
                filme
                {(collectionSummary?.filmsCount ?? films.length) === 1 ? '' : 's'}{' '}
                nesta semana, enquanto a semana anterior tinha{' '}
                {previousWeekFilmsCount}. A estrutura do site pode ter mudado.
              </p>
              {canForceAiRecollect ? (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px] border-[var(--color-warning-foreground)]/40 bg-background text-foreground hover:bg-background/90"
                  disabled={pending}
                  onClick={() => setForceAiDialogOpen(true)}
                >
                  Recoletar com IA
                </Button>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : null}

        {proposedTemplate ? (
          <ProposedTemplateBanner
            proposed={proposedTemplate}
            pending={pending}
            errorMessage={proposedTemplateError}
            onApprove={handleApproveProposedTemplate}
            onReject={handleRejectProposedTemplate}
          />
        ) : null}

        {recollectError ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível iniciar a recoleta</AlertTitle>
            <AlertDescription>{recollectError}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px]"
            onClick={addFilm}
            disabled={pending}
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Adicionar filme
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px]"
            onClick={() => persistAgenda('save')}
            disabled={pending}
          >
            Salvar agenda
          </Button>
          <Button
            type="button"
            className="min-h-[44px]"
            onClick={() => persistAgenda('finalize')}
            disabled={pending}
          >
            Finalizar
          </Button>
        </div>

        {errorMessage ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível salvar</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        {successMessage ? (
          <Alert className="border-[var(--color-success-foreground)]/30 bg-[var(--color-success-surface)] text-[var(--color-success-foreground)]">
            <AlertTitle>Sucesso</AlertTitle>
            <AlertDescription>{successMessage}</AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-4">
          {films.map((film) => (
            <FilmReviewCard
              key={film.localId}
              film={film}
              onFilmChange={updateFilm}
              onSessionChange={updateSession}
              onAddSession={addSession}
              onRemoveSession={removeSession}
              onRemoveFilm={removeFilm}
            />
          ))}
        </div>

        <p className="text-center text-sm text-muted-foreground">
          {films.length} filme{films.length === 1 ? '' : 's'} · {sessionsCount}{' '}
          sessão{sessionsCount === 1 ? '' : 'ões'}
        </p>
      </div>

      <RecollectionConfirmDialog
        open={replaceDialogOpen}
        onOpenChange={setReplaceDialogOpen}
        humanEditCount={humanEditCount}
        sessionsCount={existingSessionsCount}
        onConfirm={handleReplaceConfirm}
        pending={pending}
      />

      <ForceAiRecollectionDialog
        open={forceAiDialogOpen}
        onOpenChange={setForceAiDialogOpen}
        quotaUsed={quotaUsed}
        quotaLimit={quotaLimit}
        onConfirm={handleForceAiRecollect}
        pending={pending}
      />
    </CinemaAgendaShell>
  );
}
