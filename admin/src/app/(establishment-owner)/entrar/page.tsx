import Link from 'next/link';
import { headers } from 'next/headers';
import { MapPin } from 'lucide-react';
import { redirect } from 'next/navigation';

import { Card } from '~/components/ui/card';
import { CityContextChip } from '~/features/establishment-owner/city-context-chip';
import { GoogleSignInButton } from '~/features/establishment-owner/google-sign-in-button';
import { LoginErrorAlert } from '~/features/establishment-owner/login-error-alert';
import {
  fetchCityByHostname,
  normalizeHostname,
  type PublicCity,
} from '~/lib/city-context';

type EntrarPageProps = {
  searchParams: Promise<{ error?: string }>;
};

async function resolveLandingCity(
  host: string | null,
): Promise<PublicCity | null> {
  if (!host) {
    return null;
  }
  return fetchCityByHostname(host);
}

function citySelectorPath(error: string | undefined): string {
  if (!error) {
    return '/selecionar-cidade';
  }
  return `/selecionar-cidade?error=${encodeURIComponent(error)}`;
}

export default async function EntrarPage({ searchParams }: EntrarPageProps) {
  const [requestHeaders, params] = await Promise.all([
    headers(),
    searchParams,
  ]);
  const host = requestHeaders.get('host');
  const city = await resolveLandingCity(host);

  if (!city) {
    redirect(citySelectorPath(params.error));
  }

  const hostnameLabel = host ? normalizeHostname(host) : city.hostname;

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <section
        className="owner-marketing-panel relative hidden flex-col justify-between bg-primary p-12 text-primary-foreground lg:flex lg:w-[44%]"
        aria-hidden="true"
      >
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-foreground/15 text-lg font-bold ring-1 ring-primary-foreground/25">
              GC
            </span>
            <div>
              <p className="text-lg font-semibold tracking-tight">
                Guia Comercial
              </p>
              <p className="text-sm text-primary-foreground/80">
                Gestão do seu negócio
              </p>
            </div>
          </div>
          <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-3 py-1 text-sm font-medium ring-1 ring-primary-foreground/20">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            {city.name} · {city.stateCode}
          </p>
          <h2 className="mt-10 max-w-sm text-3xl font-semibold leading-tight tracking-tight">
            Coloque seu estabelecimento no mapa de {city.name}.
          </h2>
          <p className="mt-4 max-w-sm leading-relaxed text-primary-foreground/90">
            Cadastre-se em segundos com sua conta Google e gerencie um ou mais
            negócios — sem burocracia, sem esperar aprovação.
          </p>
        </div>
        <ul className="space-y-3 text-sm text-primary-foreground/85">
          <li className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            Cadastro gratuito e imediato
          </li>
          <li className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            Vários estabelecimentos na mesma cidade
          </li>
        </ul>
      </section>

      <main
        id="main"
        className="flex flex-1 items-center justify-center bg-mesh p-6 sm:p-10"
      >
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center justify-between gap-3 lg:hidden">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
                GC
              </span>
              <span className="text-lg font-semibold">Guia Comercial</span>
            </div>
            <CityContextChip cityName={city.name} stateCode={city.stateCode} />
          </div>

          <header className="mb-8 text-center lg:text-left">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Bem-vindo a {city.name}
            </h1>
            <p className="mt-2 text-muted-foreground">
              Comece agora com sua conta Google — rápido e seguro.
            </p>
            {hostnameLabel ? (
              <p className="mt-3 inline-block rounded-md border border-border bg-muted px-2 py-1 font-mono text-xs text-muted-foreground">
                {hostnameLabel}
              </p>
            ) : null}
          </header>

          <Card className="card-elevated space-y-6 rounded-2xl border-border p-6 sm:p-8">
            <LoginErrorAlert error={params.error} />
            <GoogleSignInButton />
            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              Ao continuar, você concorda em cadastrar-se como dono de
              estabelecimento em <strong>{city.name}</strong>. Seus dados ficam
              vinculados a esta cidade.
            </p>
          </Card>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Acessando de outra cidade?{' '}
            <Link
              href="/selecionar-cidade"
              className="font-semibold text-primary underline-offset-2 hover:underline"
            >
              Escolher cidade
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
