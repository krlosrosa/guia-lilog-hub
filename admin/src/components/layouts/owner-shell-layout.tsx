'use client';

import { LogOut, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { AdminLogoutButton } from '~/features/auth/admin-logout-button';
import { OWNER_NAV_ITEMS } from '~/features/establishment-owner/owner-nav.config';
import { getNameInitials } from '~/features/establishment-owner/owner.helpers';
import { cn } from '~/lib/utils';

type OwnerShellLayoutProps = {
  children: ReactNode;
  userName: string;
  userEmail: string;
};

function SidebarNav({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Menu principal" className={className}>
      <p className="px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        Menu
      </p>
      <ul className="mt-2 space-y-1">
        {OWNER_NAV_ITEMS.map((item) => {
          const isActive = item.isActive(pathname);
          const Icon = item.icon;

          return (
            <li key={item.id}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'owner-sidebar-link flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'owner-sidebar-link-active'
                    : 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SidebarBrand() {
  return (
    <div className="flex items-center gap-3 px-1">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-sm">
        GC
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold tracking-tight">
          Guia Comercial
        </p>
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Área do estabelecimento
        </p>
      </div>
    </div>
  );
}

function SidebarUserFooter({
  userName,
  userEmail,
}: {
  userName: string;
  userEmail: string;
}) {
  const initials = getNameInitials(userName);

  return (
    <div className="mt-auto shrink-0 space-y-3 border-t border-sidebar-border pt-4">
      <div
        className="flex items-center gap-3 rounded-xl border border-sidebar-border bg-background/60 px-3 py-2.5"
        title={userEmail}
      >
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
          aria-hidden="true"
        >
          {initials}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{userName}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {userEmail}
          </p>
        </div>
      </div>
      <AdminLogoutButton
        className="w-full min-h-[44px] justify-center gap-2 rounded-xl border-sidebar-border"
        label={
          <>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sair
          </>
        }
      />
    </div>
  );
}

export function OwnerShellLayout({
  children,
  userName,
  userEmail,
}: OwnerShellLayoutProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);
  const closeMobile = useCallback(() => setMobileOpen(false), []);

  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (mobileOpen) {
      setMobileOpen(false);
    }
  }

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <div className="flex min-h-dvh bg-mesh text-foreground">
      <aside
        className="owner-sidebar sticky top-0 hidden h-dvh w-64 shrink-0 flex-col self-start border-r border-sidebar-border bg-sidebar px-4 py-5 lg:flex"
        data-slot="owner-sidebar"
        aria-label="Barra lateral"
      >
        <SidebarBrand />
        <div className="mt-8 flex min-h-0 flex-1 flex-col overflow-hidden">
          <SidebarNav className="min-h-0 flex-1 overflow-y-auto" />
          <SidebarUserFooter userName={userName} userEmail={userEmail} />
        </div>
      </aside>

      {mobileOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-[1px] lg:hidden"
          aria-label="Fechar menu"
          onClick={closeMobile}
        />
      ) : null}

      <aside
        id="owner-mobile-sidebar"
        className={cn(
          'owner-sidebar fixed inset-y-0 left-0 z-50 flex w-[min(100vw-3rem,18rem)] flex-col border-r border-sidebar-border bg-sidebar px-4 py-5 shadow-xl transition-transform duration-200 ease-out lg:hidden',
          mobileOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none',
        )}
        aria-hidden={!mobileOpen}
        tabIndex={mobileOpen ? undefined : -1}
      >
        <div className="mb-6 flex items-center justify-between gap-3">
          <SidebarBrand />
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sidebar-border text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            aria-label="Fechar menu"
            onClick={closeMobile}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <SidebarNav
            className="min-h-0 flex-1 overflow-y-auto"
            onNavigate={closeMobile}
          />
          <SidebarUserFooter userName={userName} userEmail={userEmail} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border/70 bg-background/85 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-background/70 lg:hidden"
          data-slot="establishment-owner-shell-header"
        >
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            aria-label="Abrir menu"
            aria-expanded={mobileOpen}
            aria-controls="owner-mobile-sidebar"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <p className="truncate text-sm font-semibold">Guia Comercial</p>
          <AdminLogoutButton
            className="min-h-[40px] rounded-xl border-border/80 px-3"
            label={
              <>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">Sair</span>
              </>
            }
          />
        </header>

        <main
          className="flex-1 px-[length:var(--space-page-x)] py-6 sm:py-8 lg:py-10"
          data-slot="establishment-owner-shell-content"
          id="main-content"
        >
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>

        <footer className="border-t border-border/70 bg-background/60">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-[length:var(--space-page-x)] py-5 text-center sm:flex-row sm:text-left">
            <p className="text-xs text-muted-foreground">
              Guia Comercial · Gestão do seu negócio
            </p>
            <p className="text-xs text-muted-foreground">
              Negócios em outra cidade? Use o subdomínio da cidade com a mesma
              conta Google.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
