import { Badge } from '~/components/ui/badge';
import { Card } from '~/components/ui/card';
import { StarRatingDisplay } from '~/components/features/reviews/StarRatingDisplay';
import {
  formatAverageRating,
  isEmptyReviewSummary,
} from '~/features/reviews/review.helpers';
import type { ReviewSummaryDto } from '~/features/reviews/review.types';
import { cn } from '~/lib/utils';

type ReviewReputationSummaryProps = {
  summary: ReviewSummaryDto;
  embedded?: boolean;
  className?: string;
};

export function ReviewReputationSummary({
  summary,
  embedded = false,
  className,
}: ReviewReputationSummaryProps) {
  const isEmpty = isEmptyReviewSummary(summary);
  const averageLabel = formatAverageRating(summary.average);

  const content = isEmpty ? (
    <>
      <p className="text-sm font-semibold text-muted-foreground">
        Sem avaliações ainda
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Quando clientes avaliarem seu negócio, a média aparecerá aqui.
      </p>
    </>
  ) : (
    <>
      <p
        className={cn(
          'font-extrabold text-foreground',
          embedded ? 'text-3xl' : 'text-4xl',
        )}
        aria-label={
          averageLabel
            ? `Nota média: ${averageLabel} de 5`
            : 'Nota média indisponível'
        }
      >
        {averageLabel}
      </p>
      {summary.average !== null ? (
        <StarRatingDisplay
          rating={summary.average}
          size="sm"
          className="mt-1.5"
        />
      ) : null}
      <p className="mt-1.5 text-xs text-muted-foreground">
        {summary.total}{' '}
        {summary.total === 1 ? 'avaliação' : 'avaliações'}
      </p>
      {summary.unanswered > 0 ? (
        <Badge
          variant="secondary"
          role="status"
          className="mt-2 rounded-full border border-[var(--color-accent-muted)] bg-[color-mix(in_srgb,var(--color-accent-muted)_60%,transparent)] px-2.5 py-1 text-[10px] font-semibold text-[var(--color-accent-foreground)]"
        >
          <span
            className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[var(--color-accent-default)]"
            aria-hidden="true"
          />
          {summary.unanswered} não respondida
          {summary.unanswered === 1 ? '' : 's'}
        </Badge>
      ) : null}
    </>
  );

  if (embedded) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center text-center',
          className,
        )}
        data-component="ReviewReputationSummary"
        data-testid="review-reputation-summary"
      >
        {content}
      </div>
    );
  }

  return (
    <Card
      className={cn(
        'owner-stat-card flex flex-col items-center justify-center rounded-xl p-4 text-center shadow-sm',
        className,
      )}
      data-component="ReviewReputationSummary"
      data-testid="review-reputation-summary"
    >
      {content}
    </Card>
  );
}
