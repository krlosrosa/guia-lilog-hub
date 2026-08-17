'use client';

import { cn } from '~/lib/utils';
import type { CinemaLayout } from '~/lib/cinema-filters';

interface CinemaLayoutSwitcherProps {
  layout: CinemaLayout;
  onLayoutChange: (layout: CinemaLayout) => void;
}

function GridIcon({ active }: { active: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="currentColor"
      className={cn('h-3.5 w-3.5', active ? 'opacity-100' : 'opacity-60')}
    >
      <rect x="1" y="1" width="6" height="6" rx="1.5" />
      <rect x="9" y="1" width="6" height="6" rx="1.5" />
      <rect x="1" y="9" width="6" height="6" rx="1.5" />
      <rect x="9" y="9" width="6" height="6" rx="1.5" />
    </svg>
  );
}

function ListIcon({ active }: { active: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="currentColor"
      className={cn('h-3.5 w-3.5', active ? 'opacity-100' : 'opacity-60')}
    >
      <rect x="1" y="2" width="14" height="2.5" rx="1.25" />
      <rect x="1" y="6.75" width="14" height="2.5" rx="1.25" />
      <rect x="1" y="11.5" width="14" height="2.5" rx="1.25" />
    </svg>
  );
}

export function CinemaLayoutSwitcher({
  layout,
  onLayoutChange,
}: CinemaLayoutSwitcherProps) {
  return (
    <div
      data-component="CinemaLayoutSwitcher"
      className="inline-flex shrink-0 rounded-xl border border-neutral-200/90 bg-neutral-100/80 p-1"
      role="group"
      aria-label="Modo de exibição"
    >
      <button
        type="button"
        aria-pressed={layout === 'grid'}
        aria-label="Grade"
        onClick={() => onLayoutChange('grid')}
        className={cn(
          'flex min-h-8 min-w-9 items-center justify-center rounded-lg transition-all motion-safe:duration-[var(--duration-fast)] focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20',
          layout === 'grid'
            ? 'bg-white text-neutral-900 shadow-sm'
            : 'text-neutral-500 hover:text-neutral-700',
        )}
      >
        <GridIcon active={layout === 'grid'} />
      </button>
      <button
        type="button"
        aria-pressed={layout === 'list'}
        aria-label="Lista"
        onClick={() => onLayoutChange('list')}
        className={cn(
          'flex min-h-8 min-w-9 items-center justify-center rounded-lg transition-all motion-safe:duration-[var(--duration-fast)] focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20',
          layout === 'list'
            ? 'bg-white text-neutral-900 shadow-sm'
            : 'text-neutral-500 hover:text-neutral-700',
        )}
      >
        <ListIcon active={layout === 'list'} />
      </button>
    </div>
  );
}
