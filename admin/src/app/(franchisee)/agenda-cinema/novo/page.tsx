import { CinemaAgendaShell } from '~/features/cinema-agenda/components/cinema-agenda-shell';
import { CinemaRegistrationForm } from '~/features/cinema-agenda/components/cinema-registration-form';
import { prefetchCinemaRegistrationPage } from '~/actions/cinema-agenda/cinema-agenda.actions';

type NovoCinemaPageProps = {
  searchParams: Promise<Record<string, string | undefined>>;
};

export default async function NovoCinemaPage({
  searchParams,
}: NovoCinemaPageProps) {
  const params = await searchParams;
  const pageData = await prefetchCinemaRegistrationPage(params);

  return (
    <CinemaAgendaShell
      cities={pageData.cities}
      activeCityId={pageData.cityId}
      invalidCityFallback={pageData.invalidCityFallback}
      breadcrumbCurrent="Cadastrar cinema"
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <p className="text-sm text-muted-foreground">
          Vincule a um estabelecimento existente ou cadastre um cinema avulso — sem
          exigir dono ou assinatura.
        </p>
        <CinemaRegistrationForm
          cityId={pageData.cityId}
          cityLabel={pageData.cityLabel}
          establishments={pageData.establishments}
        />
      </div>
    </CinemaAgendaShell>
  );
}
