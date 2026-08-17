'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';

type TaxonomyNavItem = {
  href: string;
  label: string;
  isActive: (pathname: string) => boolean;
};

const TAXONOMY_NAV_ITEMS: TaxonomyNavItem[] = [
  {
    href: '/taxonomia',
    label: 'Visão geral',
    isActive: (pathname) => pathname === '/taxonomia',
  },
  {
    href: '/taxonomia/categorias',
    label: 'Categorias',
    isActive: (pathname) => pathname.startsWith('/taxonomia/categorias'),
  },
  {
    href: '/taxonomia/atributos',
    label: 'Atributos',
    isActive: (pathname) => pathname.startsWith('/taxonomia/atributos'),
  },
  {
    href: '/taxonomia/sinonimos',
    label: 'Sinônimos',
    isActive: (pathname) => pathname.startsWith('/taxonomia/sinonimos'),
  },
  {
    href: '/taxonomia/curadoria',
    label: 'Curadoria',
    isActive: (pathname) => pathname.startsWith('/taxonomia/curadoria'),
  },
];

type TaxonomyShellProps = {
  children: ReactNode;
  /** Optional override for tests and Storybook; defaults to the current route. */
  activePath?: string;
};

export function TaxonomyShell({ children, activePath }: TaxonomyShellProps) {
  const routePath = usePathname() ?? '';
  const pathname = activePath ?? routePath;

  return (
    <div className="space-y-6" data-slot="taxonomy-shell">
      <nav
        aria-label="Seções da taxonomia"
        className="overflow-x-auto pb-1"
      >
        <ul className="flex min-w-max gap-1.5">
          {TAXONOMY_NAV_ITEMS.map((item) => {
            const isActive = item.isActive(pathname);

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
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
