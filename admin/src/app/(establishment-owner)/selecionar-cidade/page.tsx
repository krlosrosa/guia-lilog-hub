import { Card } from '~/components/ui/card';
import { CitySelector } from '~/features/establishment-owner/city-selector';
import { LoginErrorAlert } from '~/features/establishment-owner/login-error-alert';
import { fetchPublicCities } from '~/lib/city-context';

type SelecionarCidadePageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function SelecionarCidadePage({
  searchParams,
}: SelecionarCidadePageProps) {
  const [cities, params] = await Promise.all([
    fetchPublicCities(),
    searchParams,
  ]);

  return (
    <main
      id="main"
      className="flex min-h-dvh items-center justify-center bg-mesh p-6"
    >
      <div className="w-full max-w-lg">
        <header className="mb-8 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground">
            GC
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
            Em qual cidade está o seu negócio?
          </h1>
          <p className="mt-2 text-muted-foreground">
            Não identificamos um subdomínio de cidade. Escolha abaixo para
            continuar o cadastro.
          </p>
        </header>

        <div className="space-y-6">
          <LoginErrorAlert error={params.error} />
          <Card className="card-elevated rounded-2xl border-border p-6 sm:p-8">
            <CitySelector cities={cities} />
          </Card>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Dica: use o endereço da sua cidade, ex.{' '}
          <span className="font-mono">bauru.guia.app</span>, para pular esta
          etapa.
        </p>
      </div>
    </main>
  );
}
