import { cn } from '~/lib/utils';

import type { SemanticProfileSource } from '~/features/taxonomy/taxonomy.types';

type OriginBadgeProps = {
  source: SemanticProfileSource;
  className?: string;
};

const ORIGIN_LABELS: Record<SemanticProfileSource, string> = {
  AI: 'Origem: IA',
  OWNER: 'Origem: Humano',
};

export function OriginBadge({ source, className }: OriginBadgeProps) {
  const isAi = source === 'AI';

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        isAi
          ? 'bg-[var(--color-info-surface)] text-[var(--color-info-foreground)] ring-[color-mix(in_srgb,var(--color-info-default)_25%,transparent)]'
          : 'bg-muted text-foreground ring-border',
        className,
      )}
    >
      {ORIGIN_LABELS[source]}
    </span>
  );
}
