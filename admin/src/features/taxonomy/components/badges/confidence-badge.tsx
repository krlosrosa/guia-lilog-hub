import { cn } from '~/lib/utils';

import type { SemanticProfileConfidence } from '~/features/taxonomy/taxonomy.types';

type ConfidenceBadgeProps = {
  confidence: SemanticProfileConfidence;
  className?: string;
};

const CONFIDENCE_LABELS: Record<SemanticProfileConfidence, string> = {
  LOW: 'Confiança baixa',
  MEDIUM: 'Confiança média',
  HIGH: 'Confiança alta',
};

export function ConfidenceBadge({ confidence, className }: ConfidenceBadgeProps) {
  const isLow = confidence === 'LOW';

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        isLow
          ? 'bg-[var(--color-warning-surface)] text-[var(--color-warning-foreground)] ring-[color-mix(in_srgb,var(--color-warning-default)_25%,transparent)]'
          : 'bg-muted text-foreground ring-border',
        className,
      )}
    >
      {CONFIDENCE_LABELS[confidence]}
    </span>
  );
}
