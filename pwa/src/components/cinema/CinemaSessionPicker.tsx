'use client';

import { useMemo, useState } from 'react';

import { trackAnalyticsEvent } from '~/lib/analytics';
import { formatPrice } from '~/lib/cinema-filters';
import type { PublicSessionDto } from '~/lib/cinema';
import { cn } from '~/lib/utils';

interface CinemaSessionPickerProps {
  sessions: PublicSessionDto[];
  ticketUrl: string | null;
  cinemaName: string;
  embedded?: boolean;
}

function groupSessionsByDay(sessions: PublicSessionDto[]) {
  const groups = new Map<string, PublicSessionDto[]>();

  for (const session of sessions) {
    const bucket = groups.get(session.sessionDate) ?? [];
    bucket.push(session);
    groups.set(session.sessionDate, bucket);
  }

  return [...groups.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([day, daySessions]) => [
      day,
      daySessions.sort((a, b) => a.startTime.localeCompare(b.startTime)),
    ] as const);
}

function formatDayTab(isoDate: string): { weekday: string; day: string; month: string } {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  const weekday = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    timeZone: 'UTC',
  })
    .format(date)
    .replace('.', '');
  const day = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  const month = new Intl.DateTimeFormat('pt-BR', {
    month: 'short',
    timeZone: 'UTC',
  }).format(date);

  return { weekday, day, month };
}

function formatDayHeading(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(date);
}

function formatLabel(format: string | null): string | null {
  if (!format) {
    return null;
  }

  return format
    .replace(/DUBLADO/i, 'Dub')
    .replace(/LEGENDADO/i, 'Leg')
    .replace(/DIGITAL/i, 'Dig')
    .replace(/\s*-\s*/g, ' · ');
}

function sessionKey(session: PublicSessionDto): string {
  return `${session.sessionDate}-${session.startTime}-${session.room ?? 'room'}`;
}

export function CinemaSessionPicker({
  sessions,
  ticketUrl,
  cinemaName,
  embedded = false,
}: CinemaSessionPickerProps) {
  const grouped = useMemo(() => groupSessionsByDay(sessions), [sessions]);
  const [selectedDay, setSelectedDay] = useState(grouped[0]?.[0] ?? '');

  const selectedSessions = useMemo(
    () => grouped.find(([day]) => day === selectedDay)?.[1] ?? [],
    [grouped, selectedDay],
  );

  const [selectedSessionKey, setSelectedSessionKey] = useState<string | null>(
    () => (selectedSessions[0] ? sessionKey(selectedSessions[0]) : null),
  );

  const selectedSession = useMemo(
    () =>
      selectedSessions.find((session) => sessionKey(session) === selectedSessionKey) ??
      selectedSessions[0] ??
      null,
    [selectedSessionKey, selectedSessions],
  );

  const handleDayChange = (day: string) => {
    setSelectedDay(day);
    const daySessions = grouped.find(([candidate]) => candidate === day)?.[1] ?? [];
    setSelectedSessionKey(daySessions[0] ? sessionKey(daySessions[0]) : null);
  };

  if (grouped.length === 0) {
    return null;
  }

  const selectedTime = selectedSession?.startTime.slice(0, 5) ?? null;
  const selectedFormat = formatLabel(selectedSession?.format ?? null);

  return (
    <section
      data-component="CinemaSessionList"
      className={cn(
        embedded
          ? undefined
          : 'overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-neutral-200/70',
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3.5">
        <div>
          <h2 className="text-base font-bold tracking-tight text-neutral-900">
            Horários
          </h2>
          <p className="mt-0.5 text-xs capitalize text-neutral-500">
            {selectedDay ? formatDayHeading(selectedDay) : ''}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-bold text-neutral-600">
          {selectedSessions.length}
        </span>
      </div>

      {grouped.length > 1 ? (
        <div className="cinema-filter-scroll flex gap-2 border-b border-neutral-100 px-4 py-3">
          {grouped.map(([day]) => {
            const { weekday, day: dayNumber, month } = formatDayTab(day);
            const isSelected = day === selectedDay;

            return (
              <button
                key={day}
                type="button"
                onClick={() => handleDayChange(day)}
                className={cn(
                  'flex min-w-[3.75rem] shrink-0 flex-col items-center rounded-xl px-2.5 py-2 transition-all motion-safe:duration-[var(--duration-fast)]',
                  isSelected
                    ? 'bg-neutral-900 text-white shadow-md shadow-neutral-900/20'
                    : 'bg-neutral-50 text-neutral-600 ring-1 ring-neutral-200/80 hover:bg-neutral-100',
                )}
              >
                <span className="text-[10px] font-bold uppercase tracking-wide">
                  {weekday}
                </span>
                <span className="mt-0.5 text-lg font-bold tabular-nums leading-none">
                  {dayNumber}
                </span>
                <span
                  className={cn(
                    'mt-0.5 text-[9px] font-medium capitalize',
                    isSelected ? 'text-white/70' : 'text-neutral-400',
                  )}
                >
                  {month}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      <ul className="grid grid-cols-3 gap-2 p-4">
        {selectedSessions.map((session) => {
          const key = sessionKey(session);
          const time = session.startTime.slice(0, 5);
          const format = formatLabel(session.format);
          const fullPrice = formatPrice(session.priceFullCents);
          const halfPrice = formatPrice(session.priceHalfCents);
          const price = fullPrice ?? halfPrice;
          const isSelected = key === (selectedSession ? sessionKey(selectedSession) : null);

          return (
            <li key={key}>
              <button
                type="button"
                data-component="CinemaSessionRow"
                aria-pressed={isSelected}
                onClick={() => setSelectedSessionKey(key)}
                className={cn(
                  'flex min-h-[4.5rem] w-full flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition-all motion-safe:duration-[var(--duration-fast)] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50',
                  isSelected
                    ? 'border-neutral-900 bg-neutral-900 text-white shadow-md shadow-neutral-900/15'
                    : 'border-neutral-200 bg-neutral-50/50 text-neutral-900 hover:border-neutral-300 hover:bg-white',
                )}
                aria-label={`${time}${session.format ? `, ${session.format}` : ''} em ${cinemaName}`}
              >
                <span className="text-lg font-bold tabular-nums leading-none">{time}</span>
                {format ? (
                  <span
                    className={cn(
                      'mt-1.5 line-clamp-2 text-[10px] font-medium leading-tight',
                      isSelected ? 'text-white/75' : 'text-neutral-500',
                    )}
                  >
                    {format}
                  </span>
                ) : null}
                {price ? (
                  <span
                    className={cn(
                      'mt-1 text-[10px] font-semibold',
                      isSelected ? 'text-white/60' : 'text-neutral-400',
                    )}
                  >
                    {price}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      {ticketUrl ? (
        <div className="border-t border-neutral-100 px-4 py-4">
          {selectedTime ? (
            <p className="mb-3 text-center text-xs text-neutral-500">
              Horário selecionado:{' '}
              <span className="font-bold text-neutral-800">{selectedTime}</span>
              {selectedFormat ? (
                <span className="text-neutral-500"> · {selectedFormat}</span>
              ) : null}
            </p>
          ) : null}
          <a
            href={ticketUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-component="CinemaFilmStickyCta"
            onClick={() => trackAnalyticsEvent('pwa_cinema_ticket_click')}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-neutral-900 text-sm font-bold text-white shadow-md shadow-neutral-900/15 transition-all hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 active:scale-[0.99]"
            aria-label={`Comprar ingressos para ${selectedTime ?? 'filme selecionado'}`}
          >
            Comprar no site do cinema
          </a>
          <p className="mt-2 text-center text-[11px] leading-snug text-neutral-400">
            A compra é concluída no site do {cinemaName}. Escolha o horário aqui
            e confirme lá.
          </p>
        </div>
      ) : null}
    </section>
  );
}
