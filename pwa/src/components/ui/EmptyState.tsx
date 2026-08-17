import { cn } from '~/lib/utils';

interface EmptyStateProps {
  title: string;
  description: string;
  className?: string;
}

export function EmptyState({ title, description, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-neutral-200 bg-surface-default px-6 py-10 text-center shadow-xs',
        className,
      )}
      data-component="EmptyState"
    >
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
        <span aria-hidden="true">🏪</span>
      </div>
      <h2 className="text-base font-semibold text-neutral-900">{title}</h2>
      <p className="mt-2 text-sm text-neutral-500">{description}</p>
    </div>
  );
}
