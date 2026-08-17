import { cn } from '~/lib/utils';

import type { IndexStatus } from '~/features/taxonomy/taxonomy.types';

type IndexStatusBadgeProps = {
  status: IndexStatus;
  className?: string;
};

const STATUS_LABELS: Record<IndexStatus, string> = {
  PENDING: 'Índice: pendente',
  INDEXED: 'Índice: atualizado',
  STALE: 'Índice: desatualizado (STALE)',
  FAILED: 'Índice: falhou',
};

export function IndexStatusBadge({ status, className }: IndexStatusBadgeProps) {
  const isStale = status === 'STALE';
  const isFailed = status === 'FAILED';

  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        isStale
          ? 'bg-[var(--color-warning-surface)] text-[var(--color-warning-foreground)] ring-[color-mix(in_srgb,var(--color-warning-default)_25%,transparent)]'
          : isFailed
            ? 'bg-[var(--color-error-surface)] text-[var(--color-error-foreground)] ring-[color-mix(in_srgb,var(--color-error-default)_25%,transparent)]'
            : 'bg-muted text-foreground ring-border',
        className,
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
