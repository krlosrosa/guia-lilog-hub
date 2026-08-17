import { Zap } from 'lucide-react';

import { cn } from '~/lib/utils';

type CollectionQuotaBadgeProps = {
  used: number;
  limit: number;
  className?: string;
};

export function CollectionQuotaBadge({
  used,
  limit,
  className,
}: CollectionQuotaBadgeProps) {
  const limitReached = used >= limit;

  return (
    <div
      role="status"
      aria-label={`Coletas usadas: ${used} de ${limit} neste mês`}
      className={cn(
        'inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm',
        limitReached
          ? 'border-[var(--color-warning-foreground)]/30 bg-[var(--color-warning-surface)] text-[var(--color-warning-foreground)]'
          : 'border-border bg-card text-foreground',
        className,
      )}
    >
      <Zap
        className={cn(
          'h-4 w-4 shrink-0',
          limitReached
            ? 'text-[var(--color-warning-foreground)]'
            : 'text-[var(--color-info-foreground)]',
        )}
        aria-hidden="true"
      />
      <span>
        <strong>{used}</strong> / {limit} coletas este mês
      </span>
      {limitReached ? (
        <span className="text-xs font-medium">Limite atingido</span>
      ) : null}
    </div>
  );
}
