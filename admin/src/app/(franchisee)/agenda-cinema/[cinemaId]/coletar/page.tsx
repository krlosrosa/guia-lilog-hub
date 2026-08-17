import { CinemaAgendaShell } from '~/features/cinema-agenda/components/cinema-agenda-shell';
import { CollectionUrlForm } from '~/features/cinema-agenda/components/collection-url-form';
import { prefetchCinemaCollectionPage } from '~/actions/cinema-agenda/cinema-agenda.actions';
import { RUN_SEARCH_PARAM } from '~/features/cinema-agenda/cinema-agenda.types';

type ColetarPageProps = {
  params: Promise<{ cinemaId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

export default async function ColetarCinemaPage({
  params,
  searchParams,
}: ColetarPageProps) {
  const { cinemaId } = await params;
  const query = await searchParams;
  const pageData = await prefetchCinemaCollectionPage({
    cinemaId,
    searchParams: query,
  });

  return (
    <CinemaAgendaShell
      cities={pageData.cities}
      activeCityId={pageData.cityId}
      invalidCityFallback={pageData.invalidCityFallback}
      weekStart={pageData.weekStart}
      breadcrumbCurrent={pageData.cinemaName}
    >
      <div className="mx-auto max-w-3xl">
        <CollectionUrlForm
          cityId={pageData.cityId}
          cinemaId={pageData.cinemaId}
          cinemaName={pageData.cinemaName}
          weekStart={pageData.weekStart}
          savedProgrammingUrl={pageData.savedProgrammingUrl}
          quotaUsed={pageData.quotaUsed}
          quotaLimit={pageData.quotaLimit}
          hasHumanEdits={pageData.hasHumanEdits}
          humanEditCount={pageData.humanEditCount}
          existingSessionsCount={pageData.existingSessionsCount}
          initialRunId={query[RUN_SEARCH_PARAM]?.trim() || null}
        />
      </div>
    </CinemaAgendaShell>
  );
}
