'use client';

import {
  Bot,
  Building2,
  DollarSign,
  Layers,
  MapPin,
  Menu,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { cn } from '~/lib/utils';

type NavItem = {
  href: string;
  label: string;
  icon: typeof MapPin;
  isActive: (pathname: string) => boolean;
};

const NAV_ITEMS: NavItem[] = [
  {
    href: '/cidades',
    label: 'Cidades',
    icon: MapPin,
    isActive: (pathname) =>
      pathname === '/cidades' || pathname.startsWith('/cidades/'),
  },
  {
    href: '/franqueados',
    label: 'Franqueados',
    icon: Users,
    isActive: (pathname) =>
      pathname === '/franqueados' || pathname.startsWith('/franqueados/'),
  },
  {
    href: '/precificacao-catalogo',
    label: 'Preços & Catálogo',
    icon: DollarSign,
    isActive: (pathname) => pathname.startsWith('/precificacao-catalogo'),
  },
  {
    href: '/taxonomia',
    label: 'Taxonomia',
    icon: Layers,
    isActive: (pathname) => pathname.startsWith('/taxonomia'),
  },
  {
    href: '/assistente/chat-teste',
    label: 'Assistente',
    icon: Bot,
    isActive: (pathname) => pathname.startsWith('/assistente'),
  },
];

function NavLink({
  item,
  pathname,
  onNavigate,
  className,
}: {
  item: NavItem;
  pathname: string;
  onNavigate?: () => void;
  className?: string;
}) {
  const isActive = item.isActive(pathname);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      aria-current={isActive ? 'page' : undefined}
      onClick={onNavigate}
      className={cn(
        'admin-nav-link inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-[color,background-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        isActive
          ? 'admin-nav-link-active bg-primary text-primary-foreground shadow-sm'
          : 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
        className,
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {item.label}
    </Link>
  );
}

export function AdminNav() {
  const pathname = usePathname() ?? '';
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <nav
        aria-label="Navegação principal"
        className="hidden items-center gap-1 md:flex"
      >
        {NAV_ITEMS.map((item) => (
          <NavLink key={item.href} item={item} pathname={pathname} />
        ))}
      </nav>

      <div className="md:hidden">
        <button
          type="button"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          aria-expanded={mobileOpen}
          aria-controls="admin-mobile-nav"
          aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>

        {mobileOpen ? (
          <nav
            id="admin-mobile-nav"
            aria-label="Navegação principal"
            className="absolute left-0 right-0 top-14 z-40 border-b border-border bg-background/95 px-[length:var(--space-page-x)] py-3 shadow-lg backdrop-blur-sm"
          >
            <ul className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <NavLink
                    item={item}
                    pathname={pathname}
                    onNavigate={() => setMobileOpen(false)}
                    className="w-full"
                  />
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
    </>
  );
}

export function AdminBrand() {
  return (
    <Link
      href="/cidades"
      className="group flex items-center gap-2.5 rounded-lg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground shadow-sm ring-1 ring-primary/20">
        <Building2 className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="hidden sm:block">
        <p className="text-sm font-semibold leading-tight tracking-tight">
          Guia Comercial
        </p>
        <p className="text-[11px] font-medium text-muted-foreground">
          Super Admin
        </p>
      </div>
    </Link>
  );
}
