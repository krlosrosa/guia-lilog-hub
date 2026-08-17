import { FranchiseeCinemaAgendaView } from '~/features/cinema-agenda/views/franchisee-cinema-agenda-view';
import { prefetchCinemaAgendaListPage } from '~/actions/cinema-agenda/cinema-agenda.actions';

type AgendaCinemaPageProps = {
  searchParams: Promise<Record<string, string | undefined>>;
};

export default async function AgendaCinemaPage({
  searchParams,
}: AgendaCinemaPageProps) {
  const params = await searchParams;
  const pageData = await prefetchCinemaAgendaListPage(params);

  return <FranchiseeCinemaAgendaView {...pageData} />;
}
