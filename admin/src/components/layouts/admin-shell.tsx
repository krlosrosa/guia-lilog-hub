import type { ReactNode } from 'react';



import { AdminBrand, AdminNav } from '~/components/layouts/admin-nav';

import { AdminLogoutButton } from '~/features/auth/admin-logout-button';



type AdminShellProps = {

  children: ReactNode;

  userEmail: string;

};



export function AdminShell({ children, userEmail }: AdminShellProps) {

  const userInitial = userEmail.charAt(0).toUpperCase();



  return (

    <div className="flex min-h-dvh flex-col bg-mesh text-foreground">

      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md">

        <div

          className="relative mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-[length:var(--space-page-x)]"

          data-slot="admin-shell-header"

        >

          <div className="flex min-w-0 items-center gap-4 md:gap-6">

            <AdminBrand />

            <AdminNav />

          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">

            <div className="hidden items-center gap-2 sm:flex">

              <span

                className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground ring-1 ring-border"

                aria-hidden="true"

              >

                {userInitial}

              </span>

              <span

                className="max-w-[200px] truncate text-sm text-muted-foreground lg:max-w-[240px]"

                title={userEmail}

              >

                {userEmail}

              </span>

            </div>

            <AdminLogoutButton className="min-h-[44px]" />

          </div>

        </div>

      </header>

      <main

        className="mx-auto w-full max-w-7xl flex-1 px-[length:var(--space-page-x)] py-[length:var(--space-section)]"

        data-slot="admin-shell-content"

      >

        {children}

      </main>

    </div>

  );

}

