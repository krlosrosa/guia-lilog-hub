import { prefetchCinemaReviewPage } from '~/actions/cinema-agenda/cinema-agenda.actions';
import { CinemaAgendaReviewView } from '~/features/cinema-agenda/views/cinema-agenda-review-view';

type RevisaoPageProps = {
  params: Promise<{ cinemaId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

export default async function RevisaoCinemaPage({
  params,
  searchParams,
}: RevisaoPageProps) {
  const { cinemaId } = await params;
  const query = await searchParams;
  const pageData = await prefetchCinemaReviewPage({
    cinemaId,
    searchParams: query,
  });

  return <CinemaAgendaReviewView {...pageData} />;
}
