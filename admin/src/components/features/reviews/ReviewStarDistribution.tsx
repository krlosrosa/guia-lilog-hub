import { Card } from '~/components/ui/card';
import {
  computeDistributionPercent,
  isEmptyReviewSummary,
} from '~/features/reviews/review.helpers';
import type { ReviewSummaryDto } from '~/features/reviews/review.types';
import { cn } from '~/lib/utils';

type ReviewStarDistributionProps = {
  summary: ReviewSummaryDto;
  embedded?: boolean;
  className?: string;
};

const STAR_LEVELS: Array<'5' | '4' | '3' | '2' | '1'> = ['5', '4', '3', '2', '1'];

export function ReviewStarDistribution({
  summary,
  embedded = false,
  className,
}: ReviewStarDistributionProps) {
  const isEmpty = isEmptyReviewSummary(summary);

  const content = (
    <>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Distribuição por estrela
      </h3>

      {isEmpty ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Nenhuma avaliação registrada para calcular a distribuição.
        </p>
      ) : (
        <ul
          className="mt-2 space-y-1.5 text-xs"
          aria-label="Distribuição de notas"
        >
          {STAR_LEVELS.map((level) => {
            const count = summary.distribution[level];
            const percent = computeDistributionPercent(count, summary.total);

            return (
              <li key={level} className="flex items-center gap-2">
                <span className="w-7 shrink-0 text-muted-foreground">{level}★</span>
                <div
                  className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
                  role="img"
                  aria-label={`${level} estrelas: ${count} avaliações (${percent}%)`}
                >
                  <div
                    className="h-full rounded-full bg-[var(--color-accent-default)] transition-[width] duration-[var(--duration-fast)] ease-[var(--ease-standard)] motion-reduce:transition-none"
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <span className="w-6 shrink-0 text-right tabular-nums text-muted-foreground">
                  {count}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );

  if (embedded) {
    return (
      <div
        className={className}
        data-component="ReviewStarDistribution"
        data-testid="review-star-distribution"
      >
        {content}
      </div>
    );
  }

  return (
    <Card
      className={cn(
        'owner-stat-card rounded-xl p-4 shadow-sm',
        className,
      )}
      data-component="ReviewStarDistribution"
      data-testid="review-star-distribution"
    >
      {content}
    </Card>
  );
}
