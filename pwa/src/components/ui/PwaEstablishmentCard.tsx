import Link from 'next/link';

import { getCategoryLabel } from '~/lib/category-labels';
import type { PublicEstablishmentDto } from '~/lib/establishments';
import { cn } from '~/lib/utils';

interface PwaEstablishmentCardProps {
  establishment: PublicEstablishmentDto;
  categoryLabel?: string;
  className?: string;
  href?: string;
}

export function PwaEstablishmentCard({
  establishment,
  categoryLabel,
  className,
  href,
}: PwaEstablishmentCardProps) {
  const label =
    categoryLabel ?? getCategoryLabel(establishment.category);
  const coverAlt = `Foto de capa de ${establishment.name}`;
  const detailHref = href ?? `/estabelecimentos/${establishment.id}`;

  return (
    <Link
      href={detailHref}
      className={cn(
        'block overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs motion-safe:transition-transform motion-safe:duration-[var(--duration-fast)] motion-safe:active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
        className,
      )}
      data-component="PwaEstablishmentCard"
      aria-label={`${establishment.name}, ${label}, ${establishment.addressSummary ?? 'sem endereço'}`}
    >
      <div className="relative aspect-[16/10] bg-neutral-100">
        {establishment.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={establishment.coverUrl}
            alt={coverAlt}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-neutral-400">
            <span aria-hidden="true" className="text-3xl">
              🏪
            </span>
          </div>
        )}
      </div>
      <div className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold text-neutral-900">
            {establishment.name}
          </h3>
          <span className="shrink-0 rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700">
            {label}
          </span>
        </div>
        {establishment.addressSummary ? (
          <p className="text-sm text-neutral-500">{establishment.addressSummary}</p>
        ) : null}
      </div>
    </Link>
  );
}
