import type { AgendaStatus } from '~/features/cinema-agenda/cinema-agenda.types';
import { cn } from '~/lib/utils';

type AgendaStatusBadgeProps = {
  status: AgendaStatus;
  className?: string;
};

const STATUS_LABELS: Record<AgendaStatus, string> = {
  DRAFT: 'Rascunho',
  FINALIZED: 'Finalizada',
  NONE: 'Sem agenda',
};

export function AgendaStatusBadge({ status, className }: AgendaStatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide',
        status === 'DRAFT' &&
          'bg-[var(--color-warning-surface)] text-[var(--color-warning-foreground)]',
        status === 'FINALIZED' &&
          'bg-[var(--color-success-surface)] text-[var(--color-success-foreground)]',
        status === 'NONE' && 'bg-muted text-muted-foreground',
        className,
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
