import { CinemaSessionRow } from '~/components/cinema/CinemaSessionRow';
import type { PublicSessionDto } from '~/lib/cinema';

interface CinemaSessionListProps {
  sessions: PublicSessionDto[];
  ticketUrl: string | null;
  cinemaName: string;
}

function groupSessionsByDay(sessions: PublicSessionDto[]) {
  const groups = new Map<string, PublicSessionDto[]>();

  for (const session of sessions) {
    const bucket = groups.get(session.sessionDate) ?? [];
    bucket.push(session);
    groups.set(session.sessionDate, bucket);
  }

  return [...groups.entries()].sort(([left], [right]) => left.localeCompare(right));
}

function formatDayLabel(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(date);
}

export function CinemaSessionList({
  sessions,
  ticketUrl,
  cinemaName,
}: CinemaSessionListProps) {
  const grouped = groupSessionsByDay(sessions);

  if (grouped.length === 0) {
    return null;
  }

  return (
    <section data-component="CinemaSessionList" className="space-y-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-neutral-900">Horários</h2>
        <p className="text-xs text-neutral-500">
          {sessions.length}{' '}
          {sessions.length === 1 ? 'sessão' : 'sessões'}
        </p>
      </div>

      {grouped.map(([day, daySessions]) => (
        <div key={day}>
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-neutral-500 capitalize">
            {formatDayLabel(day)}
          </h3>
          <ul className="cinema-session-scroll flex gap-2.5 overflow-x-auto pb-1">
            {daySessions.map((session) => (
              <CinemaSessionRow
                key={`${session.sessionDate}-${session.startTime}-${session.room ?? 'room'}`}
                session={session}
                ticketUrl={ticketUrl}
                cinemaName={cinemaName}
              />
            ))}
          </ul>
        </div>
      ))}

      {ticketUrl ? (
        <p className="text-center text-[11px] text-neutral-400">
          Toque em um horário para comprar ingressos
        </p>
      ) : null}
    </section>
  );
}
