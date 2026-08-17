import { Building2, ShieldCheck, Users } from 'lucide-react';

import { LoginForm } from '~/features/auth/login-form';

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <section
        className="admin-login-panel relative hidden flex-col justify-between p-12 lg:flex lg:w-[44%]"
        aria-hidden="true"
      >
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-50/10 text-lg font-bold ring-1 ring-neutral-50/20">
              GC
            </span>
            <div>
              <p className="text-lg font-semibold tracking-tight">
                Guia Comercial
              </p>
              <p className="text-sm text-neutral-300">Painel administrativo</p>
            </div>
          </div>
          <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-neutral-50/10 px-3 py-1 text-sm font-medium ring-1 ring-neutral-50/15">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            Acesso restrito
          </p>
          <h2 className="mt-10 max-w-sm text-3xl font-semibold leading-tight tracking-tight">
            Gestão centralizada da plataforma.
          </h2>
          <p className="mt-4 max-w-sm leading-relaxed text-neutral-300">
            Franquias, estabelecimentos, catálogo e configurações — tudo em um
            único painel seguro.
          </p>
        </div>
        <ul className="space-y-3 text-sm text-neutral-400">
          <li className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-neutral-300" aria-hidden="true" />
            Super admin, franqueados e operadores
          </li>
          <li className="flex items-center gap-2">
            <Building2 className="h-4 w-4 shrink-0 text-neutral-300" aria-hidden="true" />
            Controle de cidades e estabelecimentos
          </li>
        </ul>
      </section>

      <main
        id="main"
        className="flex flex-1 items-center justify-center bg-mesh p-6 sm:p-10"
      >
        <div className="login-enter w-full max-w-md">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              GC
            </span>
            <div>
              <p className="text-lg font-semibold tracking-tight">
                Guia Comercial
              </p>
              <p className="text-xs text-muted-foreground">Painel administrativo</p>
            </div>
          </div>

          <header className="mb-8 text-center lg:text-left">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Entrar
            </h1>
            <p className="mt-2 text-muted-foreground">
              Acesse o painel com seu e-mail e senha.
            </p>
          </header>

          <LoginForm />
        </div>
      </main>
    </div>
  );
}
