import { cn } from '~/lib/utils';

interface FilterChipProps {
  label: string;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

export function FilterChip({
  label,
  active = false,
  onClick,
  className,
}: FilterChipProps) {
  return (
    <button
      type="button"
      data-component="FilterChip"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'shrink-0 min-h-9 rounded-full border px-3.5 text-xs font-semibold transition-all motion-safe:duration-[var(--duration-fast)] focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20',
        active
          ? 'border-neutral-900 bg-neutral-900 text-white shadow-sm'
          : 'border-neutral-200/90 bg-white text-neutral-600 hover:border-neutral-300 hover:bg-neutral-50',
        className,
      )}
    >
      {label}
    </button>
  );
}
