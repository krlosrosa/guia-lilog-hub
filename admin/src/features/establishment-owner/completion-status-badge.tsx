import { Badge } from '~/components/ui/badge';
import { cn } from '~/lib/utils';

type CompletionStatusBadgeProps = {
  isComplete: boolean;
  className?: string;
};

export function CompletionStatusBadge({
  isComplete,
  className,
}: CompletionStatusBadgeProps) {
  if (isComplete) {
    return (
      <Badge
        variant="success"
        className={cn(
          'rounded-full ring-1 ring-[var(--color-success-default)]/20',
          className,
        )}
        data-component="CompletionStatusBadge"
      >
        Completo
      </Badge>
    );
  }

  return (
    <Badge
      className={cn(
        'rounded-full border-transparent bg-accent-muted text-accent-foreground',
        className,
      )}
      data-component="CompletionStatusBadge"
    >
      Incompleto
    </Badge>
  );
}
