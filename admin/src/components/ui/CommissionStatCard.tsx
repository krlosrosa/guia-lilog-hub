import { Card } from '~/components/ui/card';
import { cn } from '~/lib/utils';

type CommissionStatCardProps = {
  label: string;
  value: string;
  caption?: string;
  trendLabel?: string;
  variant?: 'default' | 'positive';
  className?: string;
};

export function CommissionStatCard({
  label,
  value,
  caption,
  trendLabel,
  variant = 'default',
  className,
}: CommissionStatCardProps) {
  const ariaLabel = caption
    ? `${label}: ${value}. ${caption}`
    : `${label}: ${value}`;

  return (
    <Card
      role="status"
      aria-label={ariaLabel}
      className={cn(
        'rounded-xl border border-border/80 p-4 shadow-sm',
        className,
      )}
    >
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span
        className={cn(
          'mt-1 block text-2xl font-extrabold tracking-tight',
          variant === 'positive'
            ? 'text-[var(--color-success-default)]'
            : 'text-foreground',
        )}
      >
        {value}
      </span>
      {trendLabel ? (
        <span className="text-[10px] font-semibold text-[var(--color-success-default)]">
          {trendLabel}
        </span>
      ) : null}
      {caption ? (
        <span className="mt-1 block text-[10px] font-medium text-muted-foreground">
          {caption}
        </span>
      ) : null}
    </Card>
  );
}
