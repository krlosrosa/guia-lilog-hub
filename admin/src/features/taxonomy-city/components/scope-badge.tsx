import { Badge } from '~/components/ui/badge';
import type { TaxonomyScope } from '~/features/taxonomy-city/taxonomy-city.types';
import { cn } from '~/lib/utils';

type ScopeBadgeProps = {
  scope: TaxonomyScope;
  className?: string;
};

export function ScopeBadge({ scope, className }: ScopeBadgeProps) {
  const isGlobal = scope === 'GLOBAL';

  return (
    <Badge
      variant="secondary"
      className={cn(
        'rounded-full font-medium',
        isGlobal
          ? 'bg-[var(--color-info-surface)] text-[var(--color-info-foreground)] ring-1 ring-[color-mix(in_srgb,var(--color-info-default)_25%,transparent)]'
          : 'bg-foreground text-background ring-1 ring-border',
        className,
      )}
    >
      {isGlobal ? 'Global' : 'Local'}
    </Badge>
  );
}
