import Link from 'next/link';

import { getCategoryLabel } from '~/lib/category-labels';
import type { PublicEstablishmentDto } from '~/lib/establishments';
import { cn } from '~/lib/utils';

interface PwaEstablishmentListItemProps {
  establishment: PublicEstablishmentDto;
  categoryLabel?: string;
  className?: string;
  href?: string;
}

export function PwaEstablishmentListItem({
  establishment,
  categoryLabel,
  className,
  href,
}: PwaEstablishmentListItemProps) {
  const label =
    categoryLabel ?? getCategoryLabel(establishment.category);
  const detailHref = href ?? `/estabelecimentos/${establishment.id}`;

  return (
    <Link
      href={detailHref}
      className={cn(
        'flex min-h-[88px] items-center gap-3 px-4 py-3 motion-safe:transition-transform motion-safe:duration-[var(--duration-fast)] motion-safe:active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40',
        className,
      )}
      data-component="PwaEstablishmentListItem"
      aria-label={`${establishment.name}, ${label}, ${establishment.addressSummary ?? 'sem endereço'}`}
    >
      <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl bg-neutral-100">
        {establishment.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={establishment.coverUrl}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-neutral-400">
            <span aria-hidden="true">🏪</span>
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate text-sm font-semibold text-neutral-900">
            {establishment.name}
          </h3>
          <span className="shrink-0 rounded-md bg-neutral-100 px-2 py-0.5 text-[10px] font-medium text-neutral-700">
            {label}
          </span>
        </div>
        {establishment.addressSummary ? (
          <p className="mt-1 truncate text-xs text-neutral-500">
            {establishment.addressSummary}
          </p>
        ) : null}
      </div>
      <span aria-hidden="true" className="shrink-0 text-neutral-400">
        ›
      </span>
    </Link>
  );
}
