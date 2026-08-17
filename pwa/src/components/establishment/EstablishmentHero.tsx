import Link from 'next/link';

import { getCategoryLabel } from '~/lib/category-labels';
import {
  buildCategoryLine,
  getTodayHoursLabel,
} from '~/lib/establishment-display';
import type { PublicEstablishmentDetailDto } from '~/lib/establishments';

interface EstablishmentHeroProps {
  establishment: PublicEstablishmentDetailDto;
  cityLabel: string;
  backHref?: string;
}

export function EstablishmentHero({
  establishment,
  cityLabel,
  backHref = '/',
}: EstablishmentHeroProps) {
  const categoryLine = buildCategoryLine({
    category: establishment.category,
    categoryName: establishment.categoryName,
    subcategoryName: establishment.subcategoryName,
    getCategoryLabel,
  });
  const todayHours = getTodayHoursLabel(establishment.businessHours);
  const coverAlt = `Foto de capa de ${establishment.name}`;

  return (
    <section
      data-component="EstablishmentHero"
      className="relative bg-neutral-950"
      aria-label={`Perfil de ${establishment.name}`}
    >
      <div className="relative aspect-[16/10] max-h-[min(42vh,18rem)] w-full overflow-hidden">
        {establishment.coverUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={establishment.coverUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-105 object-cover blur-[2px] brightness-[0.45]"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={establishment.coverUrl}
              alt={coverAlt}
              className="relative z-[1] h-full w-full object-cover"
            />
          </>
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary/20 via-primary/10 to-background">
            {establishment.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={establishment.logoUrl}
                alt={`Logo de ${establishment.name}`}
                className="h-24 w-24 rounded-3xl border border-white/20 bg-white object-cover shadow-lg"
              />
            ) : (
              <span aria-hidden="true" className="text-6xl">
                🏪
              </span>
            )}
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-neutral-950 via-neutral-950/45 to-neutral-950/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-20 bg-gradient-to-b from-neutral-950/80 to-transparent"
        />

        <Link
          href={backHref}
          aria-label="Voltar"
          className="absolute left-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-black/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <svg
            aria-hidden
            viewBox="0 0 20 20"
            fill="none"
            className="h-4 w-4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12.5 15 7.5 10l5-5" />
          </svg>
        </Link>

        <div className="absolute inset-x-0 bottom-0 z-[3] px-4 pb-8 pt-12">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/55">
            {cityLabel}
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight text-white drop-shadow-sm">
            {establishment.name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/90 backdrop-blur-sm">
              {categoryLine}
            </span>
            {todayHours ? (
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-white/75 backdrop-blur-sm">
                Hoje: {todayHours}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
