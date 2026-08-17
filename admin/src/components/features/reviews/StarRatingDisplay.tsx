import { Star } from 'lucide-react';

import { buildStarRatingAriaLabel } from '~/features/reviews/review.helpers';
import { cn } from '~/lib/utils';

type StarRatingDisplayProps = {
  rating: number;
  size?: 'sm' | 'md';
  className?: string;
};

const sizeClasses = {
  sm: 'h-3.5 w-3.5',
  md: 'h-5 w-5',
} as const;

export function StarRatingDisplay({
  rating,
  size = 'md',
  className,
}: StarRatingDisplayProps) {
  const normalized = Math.max(0, Math.min(5, Math.round(rating)));

  return (
    <div
      role="img"
      aria-label={buildStarRatingAriaLabel(normalized)}
      className={cn('inline-flex items-center gap-0.5', className)}
    >
      {Array.from({ length: 5 }, (_, index) => {
        const filled = index < normalized;

        return (
          <Star
            key={index}
            aria-hidden="true"
            className={cn(
              sizeClasses[size],
              filled
                ? 'fill-[var(--color-accent-default)] text-[var(--color-accent-default)]'
                : 'fill-muted text-muted',
            )}
          />
        );
      })}
    </div>
  );
}
