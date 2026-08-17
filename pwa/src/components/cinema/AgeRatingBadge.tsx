import { cn } from '~/lib/utils';

const ratingStyles: Record<string, string> = {
  L: 'bg-success-surface text-success-default',
  '10': 'bg-blue-100 text-blue-800',
  '12': 'bg-amber-100 text-amber-900',
  '14': 'bg-orange-100 text-orange-900',
  '16': 'bg-orange-200 text-orange-950',
  '18': 'bg-red-100 text-red-900',
};

interface AgeRatingBadgeProps {
  rating: string | null;
  className?: string;
}

export function AgeRatingBadge({ rating, className }: AgeRatingBadgeProps) {
  if (!rating) {
    return null;
  }

  const normalized = rating.toUpperCase();
  const label = normalized === 'L' ? 'L' : normalized.replace(/\D/g, '') || normalized;

  return (
    <span
      data-component="AgeRatingBadge"
      className={cn(
        'inline-flex min-h-5 items-center rounded px-1.5 text-[10px] font-bold',
        ratingStyles[normalized] ?? 'bg-neutral-100 text-neutral-700',
        className,
      )}
    >
      {label}
    </span>
  );
}
