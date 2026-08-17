'use client';

import { cn } from '~/lib/utils';

type OnboardingQuestionCardProps = {
  label: string;
  selected?: boolean;
  onSelect: () => void;
  variant?: 'default' | 'other';
};

export function OnboardingQuestionCard({
  label,
  selected = false,
  onSelect,
  variant = 'default',
}: OnboardingQuestionCardProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex min-h-[56px] w-full items-center rounded-xl border px-5 py-4 text-left transition hover:border-foreground/30 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
        variant === 'other' ? 'border-dashed' : 'border-border bg-card',
        selected ? 'border-primary bg-primary/5 shadow-sm' : '',
      )}
      data-component="OnboardingQuestionCard"
    >
      <span
        className={cn(
          'font-medium',
          variant === 'other' ? 'text-muted-foreground' : 'text-foreground',
        )}
      >
        {label}
      </span>
    </button>
  );
}
