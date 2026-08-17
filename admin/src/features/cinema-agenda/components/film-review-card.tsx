'use client';

import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Textarea } from '~/components/ui/textarea';
import { Button } from '~/components/ui/button';
import type { FieldSource } from '~/features/cinema-agenda/cinema-agenda.types';
import {
  isFieldEmpty,
  isSafeHttpUrl,
  resolveSourceBadgeState,
} from '~/features/cinema-agenda/cinema-agenda.helpers';
import { FilmSessionGrid } from '~/features/cinema-agenda/components/film-session-grid';
import type { EditableSessionRow } from '~/features/cinema-agenda/components/film-session-grid';
import { PosterThumbnail } from '~/features/cinema-agenda/components/poster-thumbnail';
import { SourceBadge } from '~/features/cinema-agenda/components/source-badge';
import { cn } from '~/lib/utils';

export type EditableFilmState = {
  localId: string;
  title: string;
  synopsis: string;
  durationMinutes: string;
  ageRating: string;
  ticketUrl: string;
  posterKey: string | null;
  posterSourceUrl: string | null;
  posterPublicUrl: string | null;
  fieldSources: Record<string, FieldSource>;
  editedFields: Record<string, boolean>;
  sessions: EditableSessionRow[];
};

type FilmReviewCardProps = {
  film: EditableFilmState;
  onFilmChange: (
    localId: string,
    field: keyof Omit<
      EditableFilmState,
      'localId' | 'fieldSources' | 'editedFields' | 'sessions' | 'posterPublicUrl'
    >,
    value: string,
  ) => void;
  onSessionChange: (
    localId: string,
    field: keyof Omit<
      EditableSessionRow,
      'localId' | 'fieldSources' | 'editedFields'
    >,
    value: string,
  ) => void;
  onAddSession: (filmLocalId: string) => void;
  onRemoveSession: (filmLocalId: string, sessionLocalId: string) => void;
  onRemoveFilm: (filmLocalId: string) => void;
};

function FieldLabel({
  label,
  fieldKey,
  value,
  fieldSources,
  edited,
}: {
  label: string;
  fieldKey: string;
  value: unknown;
  fieldSources: Record<string, FieldSource>;
  edited: boolean;
}) {
  const badge = resolveSourceBadgeState(
    fieldKey,
    value,
    fieldSources,
    edited,
  );

  return (
    <Label className="flex items-center gap-1 text-xs text-muted-foreground">
      {label}
      <SourceBadge variant={badge} />
    </Label>
  );
}

function emptyFieldProps(fieldId: string, isEmpty: boolean) {
  if (!isEmpty) {
    return {};
  }

  return {
    'aria-invalid': true as const,
    'aria-describedby': `${fieldId}-hint`,
    hintId: `${fieldId}-hint`,
  };
}

export function FilmReviewCard({
  film,
  onFilmChange,
  onSessionChange,
  onAddSession,
  onRemoveSession,
  onRemoveFilm,
}: FilmReviewCardProps) {
  const ticketLink = isSafeHttpUrl(film.ticketUrl) ? film.ticketUrl : null;

  return (
    <article
      data-component="FilmReviewCard"
      className="overflow-hidden rounded-xl border border-border bg-card shadow-sm"
    >
      <div className="flex flex-col border-b lg:flex-row">
        <div className="flex shrink-0 items-center gap-3 bg-muted/30 p-4 lg:w-48 lg:flex-col">
          <PosterThumbnail
            title={film.title || 'Filme'}
            posterUrl={film.posterPublicUrl}
            className="h-28 w-20 lg:h-36 lg:w-full"
          />
        </div>

        <div className="grid flex-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <FieldLabel
              label="Título"
              fieldKey="title"
              value={film.title}
              fieldSources={film.fieldSources}
              edited={Boolean(film.editedFields.title)}
            />
            <Input
              value={film.title}
              onChange={(event) =>
                onFilmChange(film.localId, 'title', event.target.value)
              }
              className="mt-1 min-h-[36px]"
            />
          </div>

          <div>
            <FieldLabel
              label="Classificação"
              fieldKey="ageRating"
              value={film.ageRating}
              fieldSources={film.fieldSources}
              edited={Boolean(film.editedFields.ageRating)}
            />
            {(() => {
              const empty = isFieldEmpty(film.ageRating);
              const a11y = emptyFieldProps(`${film.localId}-ageRating`, empty);
              return (
                <>
                  <Input
                    value={film.ageRating}
                    onChange={(event) =>
                      onFilmChange(film.localId, 'ageRating', event.target.value)
                    }
                    placeholder={empty ? 'Não encontrado — preencher' : undefined}
                    className={cn(
                      'mt-1 min-h-[36px]',
                      empty &&
                        'border-[var(--color-warning-foreground)]/40 bg-[var(--color-warning-surface)]/40',
                    )}
                    {...(a11y['aria-invalid']
                      ? {
                          'aria-invalid': a11y['aria-invalid'],
                          'aria-describedby': a11y['aria-describedby'],
                        }
                      : {})}
                  />
                  {a11y.hintId ? (
                    <p
                      id={a11y.hintId}
                      className="mt-0.5 text-[10px] text-[var(--color-warning-foreground)]"
                    >
                      Campo ausente na página de origem
                    </p>
                  ) : null}
                </>
              );
            })()}
          </div>

          <div>
            <FieldLabel
              label="Duração (min)"
              fieldKey="durationMinutes"
              value={film.durationMinutes}
              fieldSources={film.fieldSources}
              edited={Boolean(film.editedFields.durationMinutes)}
            />
            <Input
              inputMode="numeric"
              value={film.durationMinutes}
              onChange={(event) =>
                onFilmChange(
                  film.localId,
                  'durationMinutes',
                  event.target.value,
                )
              }
              className="mt-1 min-h-[36px]"
            />
          </div>

          <div>
            <FieldLabel
              label="Link compra"
              fieldKey="ticketUrl"
              value={film.ticketUrl}
              fieldSources={film.fieldSources}
              edited={Boolean(film.editedFields.ticketUrl)}
            />
            <Input
              type="url"
              value={film.ticketUrl}
              onChange={(event) =>
                onFilmChange(film.localId, 'ticketUrl', event.target.value)
              }
              className="mt-1 min-h-[36px] font-mono text-xs"
            />
            {ticketLink ? (
              <a
                href={ticketLink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-block text-xs text-muted-foreground underline-offset-4 hover:underline"
              >
                Abrir link
              </a>
            ) : null}
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <FieldLabel
              label="Sinopse"
              fieldKey="synopsis"
              value={film.synopsis}
              fieldSources={film.fieldSources}
              edited={Boolean(film.editedFields.synopsis)}
            />
            <Textarea
              rows={2}
              value={film.synopsis}
              onChange={(event) =>
                onFilmChange(film.localId, 'synopsis', event.target.value)
              }
              className="mt-1"
            />
          </div>
        </div>

        <div className="flex justify-end p-4 lg:border-l lg:justify-start">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive"
            aria-label={`Remover filme ${film.title || 'sem título'}`}
            onClick={() => onRemoveFilm(film.localId)}
          >
            Remover filme
          </Button>
        </div>
      </div>

      <FilmSessionGrid
        filmTitle={film.title || 'Filme'}
        sessions={film.sessions}
        weekStart=""
        onSessionChange={onSessionChange}
        onAddSession={() => onAddSession(film.localId)}
        onRemoveSession={(sessionLocalId) =>
          onRemoveSession(film.localId, sessionLocalId)
        }
      />
    </article>
  );
}
