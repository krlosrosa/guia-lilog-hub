'use client';

import { Plus, X } from 'lucide-react';

import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import type { FieldSource } from '~/features/cinema-agenda/cinema-agenda.types';
import {
  formatPriceFromCents,
  formatSessionDayLabel,
  isFieldEmpty,
  parsePriceToCents,
  resolveSourceBadgeState,
} from '~/features/cinema-agenda/cinema-agenda.helpers';
import { SourceBadge } from '~/features/cinema-agenda/components/source-badge';
import { cn } from '~/lib/utils';

export type EditableSessionRow = {
  localId: string;
  sessionDate: string;
  startTime: string;
  room: string;
  format: string;
  priceFull: string;
  priceHalf: string;
  fieldSources: Record<string, FieldSource>;
  editedFields: Record<string, boolean>;
};

type FilmSessionGridProps = {
  filmTitle: string;
  sessions: EditableSessionRow[];
  weekStart: string;
  onSessionChange: (
    localId: string,
    field: keyof Omit<
      EditableSessionRow,
      'localId' | 'fieldSources' | 'editedFields'
    >,
    value: string,
  ) => void;
  onAddSession: () => void;
  onRemoveSession: (localId: string) => void;
};

function emptyFieldProps(fieldKey: string, isEmpty: boolean) {
  if (!isEmpty) {
    return {};
  }

  const hintId = `session-${fieldKey}-hint`;
  return {
    'aria-invalid': true as const,
    'aria-describedby': hintId,
    hintId,
    hintText: 'Campo ausente na página de origem',
  };
}

export function FilmSessionGrid({
  filmTitle,
  sessions,
  onSessionChange,
  onAddSession,
  onRemoveSession,
}: FilmSessionGridProps) {
  return (
    <div data-component="FilmSessionGrid" className="overflow-x-auto">
      <Table role="table">
        <TableCaption className="sr-only">
          Sessões de {filmTitle}
        </TableCaption>
        <TableHeader>
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            <TableHead className="px-3 py-2">Dia</TableHead>
            <TableHead className="px-3 py-2">Horário</TableHead>
            <TableHead className="px-3 py-2">Sala</TableHead>
            <TableHead className="px-3 py-2">Formato</TableHead>
            <TableHead className="px-3 py-2">Inteira</TableHead>
            <TableHead className="px-3 py-2">Meia</TableHead>
            <TableHead className="px-3 py-2">Origem</TableHead>
            <TableHead className="w-8 px-3 py-2" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {sessions.map((session) => {
            const rowSource = resolveSourceBadgeState(
              'startTime',
              session.startTime,
              session.fieldSources,
              Object.values(session.editedFields).some(Boolean),
            );

            const priceHalfEmpty = isFieldEmpty(session.priceHalf);
            const priceHalfA11y = emptyFieldProps(
              `${session.localId}-priceHalf`,
              priceHalfEmpty,
            );

            return (
              <TableRow key={session.localId} className="border-t">
                <TableCell className="px-3 py-2 font-medium whitespace-nowrap">
                  {formatSessionDayLabel(session.sessionDate)}
                </TableCell>
                <TableCell className="px-3 py-2">
                  <Input
                    type="time"
                    value={session.startTime}
                    onChange={(event) =>
                      onSessionChange(
                        session.localId,
                        'startTime',
                        event.target.value,
                      )
                    }
                    className="h-8 w-28"
                  />
                </TableCell>
                <TableCell className="px-3 py-2">
                  <Input
                    value={session.room}
                    onChange={(event) =>
                      onSessionChange(session.localId, 'room', event.target.value)
                    }
                    className="h-8 w-20"
                  />
                </TableCell>
                <TableCell className="px-3 py-2">
                  <Input
                    value={session.format}
                    onChange={(event) =>
                      onSessionChange(
                        session.localId,
                        'format',
                        event.target.value,
                      )
                    }
                    className="h-8 w-28"
                  />
                </TableCell>
                <TableCell className="px-3 py-2">
                  <Input
                    value={session.priceFull}
                    onChange={(event) =>
                      onSessionChange(
                        session.localId,
                        'priceFull',
                        event.target.value,
                      )
                    }
                    placeholder="R$ 0,00"
                    className="h-8 w-24"
                  />
                </TableCell>
                <TableCell className="px-3 py-2">
                  <Input
                    value={session.priceHalf}
                    onChange={(event) =>
                      onSessionChange(
                        session.localId,
                        'priceHalf',
                        event.target.value,
                      )
                    }
                    placeholder="—"
                    className={cn(
                      'h-8 w-24',
                      priceHalfEmpty &&
                        'border-[var(--color-warning-foreground)]/40 bg-[var(--color-warning-surface)]/40',
                    )}
                    {...(priceHalfA11y['aria-invalid']
                      ? {
                          'aria-invalid': priceHalfA11y['aria-invalid'],
                          'aria-describedby': priceHalfA11y['aria-describedby'],
                        }
                      : {})}
                  />
                  {priceHalfA11y.hintId ? (
                    <p
                      id={priceHalfA11y.hintId}
                      className="mt-0.5 text-[10px] text-[var(--color-warning-foreground)]"
                    >
                      {priceHalfA11y.hintText}
                    </p>
                  ) : null}
                </TableCell>
                <TableCell className="px-3 py-2">
                  <SourceBadge variant={rowSource} />
                </TableCell>
                <TableCell className="px-3 py-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive"
                    aria-label="Remover sessão"
                    onClick={() => onRemoveSession(session.localId)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <div className="border-t bg-muted/30 px-4 py-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 px-2 text-xs"
          onClick={onAddSession}
        >
          <Plus className="mr-1 h-3 w-3" aria-hidden="true" />
          Adicionar sessão
        </Button>
      </div>
    </div>
  );
}

export function sessionRowFromDto(
  session: {
    sessionDate: string;
    startTime: string;
    room: string | null;
    format: string | null;
    priceFullCents: number | null;
    priceHalfCents: number | null;
    fieldSources: Record<string, FieldSource>;
  },
  localId: string,
): EditableSessionRow {
  return {
    localId,
    sessionDate: session.sessionDate,
    startTime: session.startTime,
    room: session.room ?? '',
    format: session.format ?? '',
    priceFull: formatPriceFromCents(session.priceFullCents),
    priceHalf: formatPriceFromCents(session.priceHalfCents),
    fieldSources: session.fieldSources,
    editedFields: {},
  };
}

export function sessionRowToSaveInput(session: EditableSessionRow) {
  return {
    sessionDate: session.sessionDate,
    startTime: session.startTime,
    room: session.room.trim() || null,
    format: session.format.trim() || null,
    priceFullCents: parsePriceToCents(session.priceFull),
    priceHalfCents: parsePriceToCents(session.priceHalf),
  };
}
