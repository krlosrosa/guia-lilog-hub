'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';

import type { FranchiseeCityDto } from '~/features/franchisees/franchisee.types';
import { CityScopeSelector } from '~/features/taxonomy-city/components/city-scope-selector';
import { CITY_SEARCH_PARAM } from '~/features/taxonomy-city/taxonomy-city.types';
import { cn } from '~/lib/utils';

type FranchiseeTaxonomyShellProps = {
  children: ReactNode;
  cities: FranchiseeCityDto[];
  activeCityId: string;
  invalidCityFallback?: boolean;
};

const NAV_ITEMS = [
  { href: '/taxonomia-cidade', label: 'Visão geral', match: (path: string) => path === '/taxonomia-cidade' },
  {
    href: '/taxonomia-cidade/categorias',
    label: 'Categorias',
    match: (path: string) => path.startsWith('/taxonomia-cidade/categorias'),
  },
  {
    href: '/taxonomia-cidade/atributos',
    label: 'Atributos',
    match: (path: string) => path.startsWith('/taxonomia-cidade/atributos'),
  },
  {
    href: '/taxonomia-cidade/sinonimos',
    label: 'Sinônimos',
    match: (path: string) => path.startsWith('/taxonomia-cidade/sinonimos'),
  },
  {
    href: '/taxonomia-cidade/curadoria',
    label: 'Curadoria',
    match: (path: string) => path.startsWith('/taxonomia-cidade/curadoria'),
  },
];

function buildHref(baseHref: string, cityId: string): string {
  return `${baseHref}?${CITY_SEARCH_PARAM}=${encodeURIComponent(cityId)}`;
}

export function FranchiseeTaxonomyShell({
  children,
  cities,
  activeCityId,
  invalidCityFallback,
}: FranchiseeTaxonomyShellProps) {
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const cityFromQuery = searchParams.get(CITY_SEARCH_PARAM) ?? activeCityId;

  return (
    <div className="space-y-6" data-testid="franchisee-taxonomy-shell">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Taxonomia da cidade
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Gerencie categorias, atributos e curadoria no escopo da sua cidade.
          </p>
        </div>
        <CityScopeSelector
          cities={cities}
          activeCityId={cityFromQuery}
          invalidCityFallback={invalidCityFallback}
        />
      </div>

      <nav
        aria-label="Seções da taxonomia da cidade"
        className="overflow-x-auto pb-1"
      >
        <ul className="flex min-w-max gap-1.5">
          {NAV_ITEMS.map((item) => {
            const isActive = item.match(pathname);
            return (
              <li key={item.href}>
                <Link
                  href={buildHref(item.href, cityFromQuery)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-[44px] items-center rounded-full border px-3 py-1.5 text-sm font-medium transition-[color,background-color,border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    isActive
                      ? 'border-primary/20 bg-primary text-primary-foreground shadow-sm'
                      : 'border-border bg-card text-muted-foreground hover:border-border hover:bg-muted/80 hover:text-foreground',
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {children}
    </div>
  );
}
