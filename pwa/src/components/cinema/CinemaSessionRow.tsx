'use client';

import { trackAnalyticsEvent } from '~/lib/analytics';
import { formatPrice } from '~/lib/cinema-filters';
import type { PublicSessionDto } from '~/lib/cinema';
import { cn } from '~/lib/utils';

interface CinemaSessionRowProps {
  session: PublicSessionDto;
  ticketUrl: string | null;
  cinemaName: string;
}

export function CinemaSessionRow({
  session,
  ticketUrl,
  cinemaName,
}: CinemaSessionRowProps) {
  const time = session.startTime.slice(0, 5);
  const fullPrice = formatPrice(session.priceFullCents);
  const halfPrice = formatPrice(session.priceHalfCents);
  const meta = [session.format, session.room].filter(Boolean).join(' · ');
  const priceLabel = [
    fullPrice ? `Int. ${fullPrice}` : null,
    halfPrice ? `Meia ${halfPrice}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const content = (
    <>
      <p className="text-lg font-bold tabular-nums leading-none text-neutral-900">{time}</p>
      {meta ? (
        <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-neutral-500">{meta}</p>
      ) : (
        <p className="mt-1.5 line-clamp-1 text-[11px] text-neutral-400">{cinemaName}</p>
      )}
      {priceLabel ? (
        <p className="mt-1 text-[10px] font-medium text-neutral-400">{priceLabel}</p>
      ) : null}
    </>
  );

  const chipClassName = cn(
    'flex min-h-[5.5rem] min-w-[6.75rem] shrink-0 snap-start flex-col rounded-2xl border p-3 text-left transition-colors motion-safe:duration-[var(--duration-fast)]',
    ticketUrl
      ? 'border-neutral-200 bg-white shadow-xs hover:border-neutral-300 hover:bg-neutral-50 active:scale-[0.98]'
      : 'border-neutral-100 bg-neutral-50',
  );

  if (ticketUrl) {
    return (
      <li data-component="CinemaSessionRow">
        <a
          href={ticketUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackAnalyticsEvent('pwa_cinema_ticket_click')}
          className={cn(chipClassName, 'focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20')}
          aria-label={`Comprar ingresso para ${time}${meta ? `, ${meta}` : ''}`}
        >
          {content}
        </a>
      </li>
    );
  }

  return (
    <li
      data-component="CinemaSessionRow"
      className={chipClassName}
    >
      {content}
    </li>
  );
}
