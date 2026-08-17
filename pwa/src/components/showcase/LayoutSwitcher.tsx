'use client';

import { cn } from '~/lib/utils';

export type ShowcaseLayout = 'cards' | 'list';

interface LayoutSwitcherProps {
  layout: ShowcaseLayout;
  onLayoutChange: (layout: ShowcaseLayout) => void;
  className?: string;
}

export function LayoutSwitcher({
  layout,
  onLayoutChange,
  className,
}: LayoutSwitcherProps) {
  return (
    <div
      className={cn('inline-flex rounded-xl border border-neutral-200 bg-white p-1', className)}
      data-component="LayoutSwitcher"
      role="group"
      aria-label="Alternar layout da vitrine"
    >
      <button
        type="button"
        aria-pressed={layout === 'cards'}
        onClick={() => onLayoutChange('cards')}
        className={cn(
          'min-h-11 rounded-lg px-3 text-xs font-medium transition-colors motion-safe:duration-[var(--duration-fast)] focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20',
          layout === 'cards'
            ? 'bg-neutral-900 text-white'
            : 'text-neutral-600 hover:bg-neutral-50',
        )}
      >
        Cards
      </button>
      <button
        type="button"
        aria-pressed={layout === 'list'}
        onClick={() => onLayoutChange('list')}
        className={cn(
          'min-h-11 rounded-lg px-3 text-xs font-medium transition-colors motion-safe:duration-[var(--duration-fast)] focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20',
          layout === 'list'
            ? 'bg-neutral-900 text-white'
            : 'text-neutral-600 hover:bg-neutral-50',
        )}
      >
        Lista
      </button>
    </div>
  );
}
