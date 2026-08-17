/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';

import { ReviewsView } from '~/components/features/reviews/ReviewsView';

const mockListEstablishmentReviews = vi.fn();
const mockGetEstablishmentReviewSummary = vi.fn();
const mockRemoveReviewReplyAction = vi.fn();
const mockTrack = vi.fn();

vi.mock('~/actions/reviews.actions', () => ({
  listEstablishmentReviews: (...args: unknown[]) =>
    mockListEstablishmentReviews(...args),
  getEstablishmentReviewSummary: (...args: unknown[]) =>
    mockGetEstablishmentReviewSummary(...args),
  removeReviewReplyAction: (...args: unknown[]) =>
    mockRemoveReviewReplyAction(...args),
  submitReviewReplyAction: vi.fn(),
  updateReviewReplyAction: vi.fn(),
  reportReviewAction: vi.fn(),
}));

vi.mock('~/lib/analytics/track', () => ({
  track: (...args: unknown[]) => mockTrack(...args),
}));

vi.mock('~/components/features/reviews/ReviewFilterBar', () => ({
  ReviewFilterBar: ({
    onFiltersChange,
  }: {
    filters: unknown;
    onFiltersChange: (filters: {
      replyStatus: 'ALL' | 'ANSWERED' | 'UNANSWERED';
      rating: 'ALL' | 1 | 2 | 3 | 4 | 5;
      sortOrder: 'asc' | 'desc';
    }) => void;
  }) => (
    <div data-testid="review-filter-bar-mock">
      <button
        type="button"
        onClick={() =>
          onFiltersChange({
            replyStatus: 'UNANSWERED',
            rating: 'ALL',
            sortOrder: 'desc',
          })
        }
      >
        Aplicar filtro não respondidas
      </button>
      <button
        type="button"
        onClick={() =>
          onFiltersChange({
            replyStatus: 'ANSWERED',
            rating: 1,
            sortOrder: 'desc',
          })
        }
      >
        Aplicar filtro vazio
      </button>
    </div>
  ),
}));

function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

const summaryWithReviews = {
  average: 4.3,
  total: 3,
  unanswered: 1,
  distribution: { '1': 0, '2': 0, '3': 0, '4': 2, '5': 1 },
};

const pendingReview = {
  id: 'rev-pending',
  rating: 4,
  comment: 'Ótimo atendimento.',
  authorDisplayName: 'Cliente A',
  createdAt: '2026-08-12T12:00:00.000Z',
  replyText: null,
  repliedAt: null,
  replyUpdatedAt: null,
  hasPendingReport: false,
};

describe('ReviewsView', () => {
  beforeEach(() => {
    mockListEstablishmentReviews.mockReset();
    mockGetEstablishmentReviewSummary.mockReset();
    mockTrack.mockReset();
  });

  it('renders summary and review list', async () => {
    mockGetEstablishmentReviewSummary.mockResolvedValue(summaryWithReviews);
    mockListEstablishmentReviews.mockResolvedValue({
      data: [pendingReview],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    renderWithQuery(
      <ReviewsView
        establishments={[{ id: 'est-1', name: 'Restaurante Teste' }]}
        initialEstablishmentId="est-1"
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    expect(
      await screen.findByRole('heading', { name: 'Avaliações' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('4,3')).toBeInTheDocument();
    expect(screen.getByText('Cliente A')).toBeInTheDocument();
    expect(mockTrack).toHaveBeenCalledWith('owner_reviews_viewed', {
      review_state: 'with_reviews',
    });
  });

  it('filters unanswered reviews', async () => {
    mockGetEstablishmentReviewSummary.mockResolvedValue(summaryWithReviews);
    mockListEstablishmentReviews.mockResolvedValue({
      data: [pendingReview],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    const user = userEvent.setup();

    renderWithQuery(
      <ReviewsView
        establishments={[{ id: 'est-1', name: 'Restaurante Teste' }]}
        initialEstablishmentId="est-1"
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    await screen.findByText('Cliente A');
    await user.click(
      screen.getByRole('button', { name: 'Aplicar filtro não respondidas' }),
    );

    await waitFor(() => {
      expect(mockListEstablishmentReviews).toHaveBeenLastCalledWith(
        expect.objectContaining({ replyStatus: 'UNANSWERED' }),
      );
    });
  });

  it('shows empty state when establishment has no reviews', async () => {
    mockGetEstablishmentReviewSummary.mockResolvedValue({
      average: null,
      total: 0,
      unanswered: 0,
      distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
    });
    mockListEstablishmentReviews.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });

    renderWithQuery(
      <ReviewsView
        establishments={[{ id: 'est-1', name: 'Restaurante Teste' }]}
        initialEstablishmentId="est-1"
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    expect(
      await screen.findByTestId('reviews-empty-state'),
    ).toBeInTheDocument();
    expect(screen.getByText('Ainda não há avaliações')).toBeInTheDocument();
  });

  it('shows filter empty state with clear action', async () => {
    mockGetEstablishmentReviewSummary.mockResolvedValue(summaryWithReviews);
    mockListEstablishmentReviews
      .mockResolvedValueOnce({
        data: [pendingReview],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      })
      .mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      });

    const user = userEvent.setup();

    renderWithQuery(
      <ReviewsView
        establishments={[{ id: 'est-1', name: 'Restaurante Teste' }]}
        initialEstablishmentId="est-1"
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    await screen.findByText('Cliente A');
    await user.click(screen.getByRole('button', { name: 'Aplicar filtro vazio' }));

    expect(
      await screen.findByTestId('reviews-filter-empty-state'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Limpar filtros' }),
    ).toBeInTheDocument();
  });

  it('opens report dialog from review card', async () => {
    mockGetEstablishmentReviewSummary.mockResolvedValue(summaryWithReviews);
    mockListEstablishmentReviews.mockResolvedValue({
      data: [pendingReview],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    const user = userEvent.setup();

    renderWithQuery(
      <ReviewsView
        establishments={[{ id: 'est-1', name: 'Restaurante Teste' }]}
        initialEstablishmentId="est-1"
        cityName="Bauru"
        stateCode="SP"
      />,
    );

    await screen.findByText('Cliente A');
    await user.click(screen.getByTestId('review-report-button-rev-pending'));

    expect(
      await screen.findByRole('dialog', { name: 'Denunciar avaliação' }),
    ).toBeInTheDocument();
  });
});
