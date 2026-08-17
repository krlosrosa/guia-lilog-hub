import type { ReactNode } from 'react';

import { ReviewOwnerReply } from '~/components/features/reviews/ReviewOwnerReply';
import { StarRatingDisplay } from '~/components/features/reviews/StarRatingDisplay';
import { Badge } from '~/components/ui/badge';
import {
  formatReviewDate,
  resolveReviewCardVariant,
} from '~/features/reviews/review.helpers';
import type { ReviewDto } from '~/features/reviews/review.types';
import { cn } from '~/lib/utils';

type ReviewCardProps = {
  review: ReviewDto;
  actions?: ReactNode;
  replyActions?: ReactNode;
  className?: string;
};

function resolveStatusBadge(review: ReviewDto) {
  if (review.hasPendingReport) {
    return (
      <Badge
        variant="outline"
        role="status"
        className="rounded-full border-[var(--color-error-default)]/40 bg-[color-mix(in_srgb,var(--color-error-surface)_35%,transparent)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-error-default)]"
      >
        Denúncia pendente
      </Badge>
    );
  }

  if (review.replyText) {
    return (
      <Badge
        variant="success"
        className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
      >
        Respondida
      </Badge>
    );
  }

  return (
    <Badge
      variant="secondary"
      className="rounded-full border border-[var(--color-accent-muted)] bg-[color-mix(in_srgb,var(--color-accent-muted)_50%,transparent)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-accent-foreground)]"
    >
      Aguardando resposta
    </Badge>
  );
}

export function ReviewCard({
  review,
  actions,
  replyActions,
  className,
}: ReviewCardProps) {
  const variant = resolveReviewCardVariant(review);

  return (
    <article
      className={cn(
        'owner-stat-card rounded-xl border bg-card p-4 shadow-sm transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] motion-reduce:transition-none',
        variant === 'pending' &&
          'border-[var(--color-accent-muted)] bg-[color-mix(in_srgb,var(--color-accent-muted)_12%,var(--color-surface-default))]',
        variant === 'responded' && 'border-border/80',
        variant === 'reported' && 'border-[var(--color-error-default)]/30',
        className,
      )}
      data-component="ReviewCard"
      data-testid={`review-card-${review.id}`}
    >
      <header className="mb-2.5 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-sm font-semibold text-foreground">
              {review.authorDisplayName}
            </h3>
            <span className="text-[11px] text-muted-foreground">
              {formatReviewDate(review.createdAt)}
            </span>
            {resolveStatusBadge(review)}
          </div>
          <StarRatingDisplay rating={review.rating} size="sm" className="mt-1" />
        </div>
        {actions ? (
          <div className="flex items-center gap-2">{actions}</div>
        ) : null}
      </header>

      {review.comment ? (
        <p className="text-sm leading-relaxed text-foreground/90">{review.comment}</p>
      ) : (
        <p className="text-sm italic text-muted-foreground">
          Avaliação sem comentário escrito.
        </p>
      )}

      {review.replyText ? (
        <ReviewOwnerReply
          replyText={review.replyText}
          repliedAt={review.repliedAt}
          replyUpdatedAt={review.replyUpdatedAt}
          className="mt-3"
          actions={replyActions}
        />
      ) : null}

      {!review.replyText && replyActions ? (
        <footer className="mt-3 border-t border-border/60 pt-3">{replyActions}</footer>
      ) : null}
    </article>
  );
}
