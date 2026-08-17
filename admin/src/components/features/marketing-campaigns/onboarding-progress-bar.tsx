'use client';

import { cn } from '~/lib/utils';

type OnboardingProgressBarProps = {
  current: number;
  total: number;
  slotLabel?: string;
  className?: string;
};

export function OnboardingProgressBar({
  current,
  total,
  slotLabel,
  className,
}: OnboardingProgressBarProps) {
  const safeTotal = Math.max(total, 1);
  const percentage = Math.min(100, Math.round((current / safeTotal) * 100));

  return (
    <div
      className={cn('w-full', className)}
      data-component="OnboardingProgressBar"
      role="progressbar"
      aria-valuenow={current}
      aria-valuemin={1}
      aria-valuemax={safeTotal}
      aria-label={`Progresso do onboarding: pergunta ${current} de ${safeTotal}`}
    >
      <div className="mb-2 flex justify-between text-xs text-muted-foreground">
        <span>
          Pergunta {current} de {safeTotal}
        </span>
        {slotLabel ? <span>Slot: {slotLabel}</span> : null}
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300 motion-reduce:transition-none"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
