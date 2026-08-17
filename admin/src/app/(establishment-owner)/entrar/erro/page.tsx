import Link from 'next/link';

import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { GoogleSignInButton } from '~/features/establishment-owner/google-sign-in-button';
import {
  fetchPublicCities,
  getResolvedCityContextId,
  isValidCityContextId,
  type PublicCity,
} from '~/lib/city-context';

type EntrarErroPageProps = {
  searchParams: Promise<{
    email?: string;
    reason?: string;
  }>;
};

async function resolveErrorCity(): Promise<PublicCity | null> {
  const cityId = await getResolvedCityContextId();
  if (!cityId || !isValidCityContextId(cityId)) {
    return null;
  }
  const cities = await fetchPublicCities();
  return cities.find((city) => city.id === cityId) ?? null;
}

export default async function EntrarErroPage({ searchParams }: EntrarErroPageProps) {
  const params = await searchParams;
  const email = params.email?.trim();
  const city = await resolveErrorCity();
  const cityLabel = city ? `${city.name} · ${city.stateCode}` : null;

  return (
    <main
      id="main"
      className="flex min-h-dvh items-center justify-center bg-mesh p-6"
    >
      <div className="w-full max-w-md">
        <header className="mb-6 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground">
            GC
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">
            Não foi possível entrar
          </h1>
          {cityLabel ? (
            <p className="mt-2 text-muted-foreground">{cityLabel}</p>
          ) : null}
        </header>

        <Alert variant="destructive" className="rounded-xl">
          <AlertTitle>Este e-mail já está em uso</AlertTitle>
          <AlertDescription>
            {email ? (
              <>
                A conta <strong>{email}</strong> já pertence a um perfil interno
                (Super Admin ou Franqueado). Use outra conta Google ou acesse a
                área administrativa correspondente.
              </>
            ) : (
              <>
                Este e-mail já pertence a um perfil interno (Super Admin ou
                Franqueado). Use outra conta Google ou acesse a área
                administrativa correspondente.
              </>
            )}
          </AlertDescription>
        </Alert>

        <Card className="card-elevated mt-6 space-y-4 rounded-2xl border-border p-6">
          <GoogleSignInButton label="Tentar com outra conta Google" />
          <Button variant="outline" className="min-h-11 w-full" asChild>
            <Link href="/entrar">Voltar</Link>
          </Button>
        </Card>
      </div>
    </main>
  );
}
