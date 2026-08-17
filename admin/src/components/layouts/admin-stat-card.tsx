'use client';

import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';

type AdminStatCardProps = {
  label: string;
  value: number | string;
  hint?: string;
  icon?: ReactNode;
  valueClassName?: string;
  variant?: 'default' | 'success' | 'warning';
  className?: string;
  ariaLabel?: string;
  /** When true, omits role="status" (use when wrapped in a link). */
  decorative?: boolean;
};

export function AdminStatCard({
  label,
  value,
  hint,
  icon,
  valueClassName,
  variant = 'default',
  className,
  ariaLabel,
  decorative = false,
}: AdminStatCardProps) {
  const isWarning = variant === 'warning';
  const isSuccess = variant === 'success';

  return (
    <div
      role={decorative ? undefined : 'status'}
      aria-label={decorative ? undefined : (ariaLabel ?? `${label}: ${value}`)}
      className={cn(
        'admin-stat-card rounded-xl border px-4 py-3.5',
        isWarning
          ? 'border-[color-mix(in_srgb,var(--color-warning-default)_30%,transparent)] bg-[var(--color-warning-surface)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--color-warning-default)_20%,transparent)]'
          : 'border-border/80 bg-card',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p
          className={cn(
            'text-xs font-medium',
            isWarning
              ? 'text-[var(--color-warning-foreground)]'
              : 'text-muted-foreground',
          )}
        >
          {label}
          {isWarning ? (
            <span className="sr-only"> — requer atenção</span>
          ) : null}
        </p>
        {icon ? (
          <span
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
              isWarning
                ? 'bg-[color-mix(in_srgb,var(--color-warning-default)_12%,transparent)] text-[var(--color-warning-default)]'
                : isSuccess
                  ? 'bg-[color-mix(in_srgb,var(--color-success-default)_10%,transparent)] text-[var(--color-success-default)]'
                  : 'bg-muted text-muted-foreground',
            )}
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <p
          className={cn(
            'text-2xl font-semibold tabular-nums tracking-tight',
            isWarning
              ? 'text-[var(--color-warning-foreground)]'
              : isSuccess
                ? 'text-[var(--color-success-default)]'
                : 'text-foreground',
            valueClassName,
          )}
        >
          {value}
        </p>
        {hint ? (
          <span
            className={cn(
              'text-[11px]',
              isWarning
                ? 'text-[color-mix(in_srgb,var(--color-warning-foreground)_80%,transparent)]'
                : 'text-muted-foreground',
            )}
          >
            {hint}
          </span>
        ) : null}
      </div>
    </div>
  );
}

type AdminStatGridProps = {
  children: ReactNode;
  filterNote?: string;
  className?: string;
};

export function AdminStatGrid({
  children,
  filterNote,
  className,
}: AdminStatGridProps) {
  return (
    <div className={cn('space-y-2', className)}>
      {filterNote ? (
        <p className="text-xs text-muted-foreground">{filterNote}</p>
      ) : null}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>
    </div>
  );
}
