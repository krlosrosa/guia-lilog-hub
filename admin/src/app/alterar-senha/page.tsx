import { ShieldCheck } from 'lucide-react';
import { redirect } from 'next/navigation';

import { ChangePasswordForm } from '~/features/auth/change-password-form';
import { assertAuthenticated, homeRouteForRole } from '~/lib/assert-role';
import { getMustChangePasswordFromCookies } from '~/lib/session-cookies';

export default async function AlterarSenhaPage() {
  const user = await assertAuthenticated();

  if (!(await getMustChangePasswordFromCookies())) {
    redirect(homeRouteForRole(user.role));
  }

  return (
    <div className="flex min-h-dvh flex-col bg-mesh">
      <header className="border-b border-border/80 bg-background/90 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground shadow-sm">
            GC
          </span>
          <div>
            <p className="text-sm font-semibold tracking-tight">Guia Comercial</p>
            <p className="text-[11px] text-muted-foreground">Super Admin</p>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="admin-page-enter w-full max-w-md space-y-6">
          <div className="text-center">
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Primeiro acesso
            </span>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Alterar senha
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Por segurança, defina uma nova senha antes de continuar no painel.
            </p>
          </div>
          <ChangePasswordForm />
        </div>
      </main>
    </div>
  );
}
