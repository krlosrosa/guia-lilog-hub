'use client';

import { LogOut, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useState, type ReactNode } from 'react';

import { AdminLogoutButton } from '~/features/auth/admin-logout-button';
import { FRANCHISEE_NAV_ITEMS } from '~/features/franchisees/franchisee-nav.config';
import { getNameInitials } from '~/features/franchisees/city-link-manager.helpers';
import { cn } from '~/lib/utils';

type FranchiseeShellProps = {
  children: ReactNode;
  userName: string;
  userEmail?: string;
};

function FranchiseeNav({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Navegação principal" className={className}>
      <ul className="flex flex-col gap-1 md:flex-row md:items-center md:gap-1">
        {FRANCHISEE_NAV_ITEMS.map((item) => {
          const isActive = item.isActive(pathname);
          const Icon = item.icon;

          return (
            <li key={item.id}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-[44px] w-full items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors md:w-auto',
                  isActive
                    ? 'bg-primary/10 text-primary'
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

export function FranchiseeShell({
  children,
  userName,
  userEmail,
}: FranchiseeShellProps) {
  const pathname = usePathname();
  const initials = getNameInitials(userName);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (mobileOpen) {
      setMobileOpen(false);
    }
  }

  return (
    <div
      data-theme="franchisee"
      className="flex min-h-dvh flex-col bg-mesh text-foreground"
    >
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
        <div
          className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-[length:var(--space-page-x)]"
          data-slot="franchisee-shell-header"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-sm">
                GC
              </span>
              <div className="hidden min-w-0 sm:block">
                <p className="truncate text-sm font-semibold tracking-tight">
                  Guia Comercial
                </p>
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Portal do Franqueado
                </p>
              </div>
            </div>

            <FranchiseeNav className="hidden md:block" />
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-card text-muted-foreground md:hidden"
              aria-expanded={mobileOpen}
              aria-controls="franchisee-mobile-nav"
              aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
              onClick={() => setMobileOpen((open) => !open)}
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            <div
              className="hidden items-center gap-3 rounded-full border border-border bg-card py-1 pl-1 pr-4 shadow-sm sm:flex"
              title={userEmail ?? userName}
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
                aria-hidden="true"
              >
                {initials}
              </span>
              <div className="min-w-0 max-w-[200px]">
                <p className="truncate text-sm font-medium">{userName}</p>
                {userEmail ? (
                  <p className="truncate text-[11px] text-muted-foreground">
                    {userEmail}
                  </p>
                ) : null}
              </div>
            </div>

            <AdminLogoutButton
              className="min-h-[44px] gap-2 rounded-xl border-border/80"
              label={
                <>
                  <LogOut className="h-4 w-4 sm:hidden" aria-hidden="true" />
                  <span className="hidden sm:inline">Sair</span>
                  <span className="sr-only sm:hidden">Sair da conta</span>
                </>
              }
            />
          </div>
        </div>

        {mobileOpen ? (
          <div
            id="franchisee-mobile-nav"
            className="border-t border-border/70 bg-background px-[length:var(--space-page-x)] py-3 md:hidden"
          >
            <FranchiseeNav onNavigate={closeMobile} />
          </div>
        ) : null}
      </header>

      <main
        className="mx-auto w-full max-w-7xl flex-1 px-[length:var(--space-page-x)] py-8 sm:py-10"
        data-slot="franchisee-shell-content"
        id="main-content"
      >
        {children}
      </main>

      <footer className="border-t border-border/70 bg-background/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-[length:var(--space-page-x)] py-6 text-center sm:flex-row sm:text-left">
          <p className="text-xs text-muted-foreground">
            Guia Comercial · Portal do Franqueado
          </p>
          <p className="text-xs text-muted-foreground">
            Dúvidas? Entre em contato com o suporte da rede.
          </p>
        </div>
      </footer>
    </div>
  );
}
