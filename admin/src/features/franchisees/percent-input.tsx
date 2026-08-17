'use client';

import * as React from 'react';

import { Input } from '~/components/ui/input';
import { cn } from '~/lib/utils';

export type PercentInputProps = Omit<
  React.ComponentProps<typeof Input>,
  'type' | 'inputMode' | 'min' | 'max' | 'step'
>;

export const PercentInput = React.forwardRef<HTMLInputElement, PercentInputProps>(
  ({ className, ...props }, ref) => (
    <div className="relative">
      <Input
        ref={ref}
        type="number"
        inputMode="decimal"
        min={0}
        max={100}
        step={0.1}
        className={cn(
          'input-refined min-h-[44px] bg-muted/40 pr-10 focus-visible:bg-background',
          className,
        )}
        {...props}
      />
      <span
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground"
        aria-hidden="true"
      >
        %
      </span>
    </div>
  ),
);
PercentInput.displayName = 'PercentInput';
