import { TrendingUp, Star } from 'lucide-react';
import Link from 'next/link';

import { PlanBadge } from '~/components/shared/PlanBadge';
import { getCategoryLabel } from '~/lib/category-labels';
import type { PublicEstablishmentDto } from '~/lib/establishments';
import { getTrendingBusinesses } from '~/lib/home-mock-data';
import { cn } from '~/lib/utils';

interface HomeTrendingBusinessesProps {
  establishments?: PublicEstablishmentDto[];
}

export function HomeTrendingBusinesses({
  establishments = [],
}: HomeTrendingBusinessesProps) {
  const trending = establishments.length > 0 ? establishments.slice(0, 5) : null;
  const mockTrending = getTrendingBusinesses();

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 px-4">
        <TrendingUp className="h-5 w-5 text-primary" aria-hidden="true" />
        <h2 className="font-display text-lg font-bold text-foreground">Empresas em Alta</h2>
      </div>
      <div className="space-y-2 px-4">
        {trending
          ? trending.map((business) => (
              <Link
                key={business.id}
                href={`/estabelecimentos/${business.id}`}
                className="flex w-full items-center gap-3 rounded-xl bg-card p-3 text-left shadow-sm transition-transform active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-muted">
                  {business.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={business.coverUrl}
                      alt={business.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xl">
                      🏪
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-sm font-semibold text-foreground">
                      {business.name}
                    </h3>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {getCategoryLabel(business.category)}
                  </p>
                  {business.addressSummary ? (
                    <p className="truncate text-[10px] text-muted-foreground">
                      {business.addressSummary}
                    </p>
                  ) : null}
                </div>
              </Link>
            ))
          : mockTrending.map((business) => (
              <button
                key={business.id}
                type="button"
                className="flex w-full items-center gap-3 rounded-xl bg-card p-3 text-left shadow-sm transition-transform active:scale-[0.98]"
              >
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-muted">
              <img
                src={business.logo}
                alt={business.name}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-sm font-semibold text-foreground">
                  {business.name}
                </h3>
                {business.plan !== 'free' ? (
                  <PlanBadge plan={business.plan} size="sm" />
                ) : null}
              </div>
              <p className="truncate text-xs text-muted-foreground">{business.category}</p>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-0.5">
                  <Star className="h-3 w-3 fill-accent text-accent" aria-hidden="true" />
                  <span className="text-[11px] font-semibold">{business.rating}</span>
                </div>
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    business.isOpen ? 'bg-primary' : 'bg-destructive',
                  )}
                  aria-hidden="true"
                />
                <span className="text-[10px] text-muted-foreground">
                  {business.isOpen ? 'Aberto' : 'Fechado'}
                </span>
              </div>
            </div>
              </button>
            ))}
      </div>
    </section>
  );
}
