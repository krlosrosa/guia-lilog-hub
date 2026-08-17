import { cn } from '~/lib/utils';

export type SourceBadgeVariant = 'ai' | 'human' | 'missing';

type SourceBadgeProps = {
  variant: SourceBadgeVariant;
  className?: string;
};

const LABELS: Record<SourceBadgeVariant, string> = {
  ai: 'IA',
  human: 'Você',
  missing: 'Vazio',
};

const VARIANT_CLASSES: Record<SourceBadgeVariant, string> = {
  ai: 'bg-[var(--color-info-surface)] text-[var(--color-info-foreground)]',
  human:
    'bg-[var(--color-success-surface)] text-[var(--color-success-foreground)]',
  missing:
    'bg-[var(--color-warning-surface)] text-[var(--color-warning-foreground)]',
};

export function SourceBadge({ variant, className }: SourceBadgeProps) {
  return (
    <span
      data-component="SourceBadge"
      data-variant={variant}
      className={cn(
        'inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold uppercase',
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {LABELS[variant]}
    </span>
  );
}
