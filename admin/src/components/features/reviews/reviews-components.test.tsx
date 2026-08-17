/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';

import { ReviewCard } from '~/components/features/reviews/ReviewCard';
import { ReviewOwnerReply } from '~/components/features/reviews/ReviewOwnerReply';
import { ReviewReputationSummary } from '~/components/features/reviews/ReviewReputationSummary';
import { ReviewStarDistribution } from '~/components/features/reviews/ReviewStarDistribution';
import { StarRatingDisplay } from '~/components/features/reviews/StarRatingDisplay';

const baseReview = {
  id: 'rev-1',
  rating: 4,
  comment: 'Comida excelente.',
  authorDisplayName: 'Fernanda Lima',
  createdAt: '2026-08-12T12:00:00.000Z',
  replyText: null,
  repliedAt: null,
  replyUpdatedAt: null,
  hasPendingReport: false,
};

describe('review presentation components', () => {
  it('StarRatingDisplay exposes accessible label', () => {
    render(<StarRatingDisplay rating={4} />);

    expect(screen.getByRole('img', { name: '4 de 5 estrelas' })).toBeInTheDocument();
  });

  it('ReviewReputationSummary renders neutral empty state without average', () => {
    render(
      <ReviewReputationSummary
        summary={{
          average: null,
          total: 0,
          unanswered: 0,
          distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
        }}
      />,
    );

    expect(screen.getByText('Sem avaliações ainda')).toBeInTheDocument();
    expect(screen.queryByText('0,0')).not.toBeInTheDocument();
  });

  it('ReviewReputationSummary renders average and pending badge', () => {
    render(
      <ReviewReputationSummary
        summary={{
          average: 4.3,
          total: 47,
          unanswered: 3,
          distribution: { '1': 0, '2': 2, '3': 3, '4': 13, '5': 29 },
        }}
      />,
    );

    expect(screen.getByText('4,3')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('3 não respondidas');
  });

  it('ReviewStarDistribution exposes textual bar labels', () => {
    render(
      <ReviewStarDistribution
        summary={{
          average: 4.3,
          total: 10,
          unanswered: 1,
          distribution: { '1': 0, '2': 1, '3': 1, '4': 3, '5': 5 },
        }}
      />,
    );

    expect(
      screen.getByLabelText('Distribuição de notas'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/5 estrelas: 5 avaliações/i)).toBeInTheDocument();
  });

  it('ReviewCard distinguishes pending and responded states', () => {
    const { rerender } = render(<ReviewCard review={baseReview} />);

    expect(screen.getByText('Aguardando resposta')).toBeInTheDocument();

    rerender(
      <ReviewCard
        review={{
          ...baseReview,
          replyText: 'Obrigado pela visita!',
          repliedAt: '2026-08-13T12:00:00.000Z',
          replyUpdatedAt: '2026-08-13T12:00:00.000Z',
        }}
      />,
    );

    expect(screen.getByText('Respondida')).toBeInTheDocument();
    expect(screen.getByText('Obrigado pela visita!')).toBeInTheDocument();
  });

  it('ReviewCard shows pending report badge', () => {
    render(
      <ReviewCard
        review={{
          ...baseReview,
          hasPendingReport: true,
        }}
      />,
    );

    expect(screen.getByText('Denúncia pendente')).toBeInTheDocument();
  });

  it('ReviewOwnerReply shows public vitrine notice', () => {
    render(
      <ReviewOwnerReply
        replyText="Obrigado!"
        repliedAt="2026-08-13T12:00:00.000Z"
        replyUpdatedAt="2026-08-13T12:00:00.000Z"
      />,
    );

    expect(screen.getByText(/vitrine/i)).toBeInTheDocument();
  });
});
