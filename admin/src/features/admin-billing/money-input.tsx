'use client';

import * as React from 'react';

import { Input } from '~/components/ui/input';
import { cn } from '~/lib/utils';

export type MoneyInputProps = Omit<
  React.ComponentProps<typeof Input>,
  'type' | 'inputMode' | 'min' | 'step'
>;

export const MoneyInput = React.forwardRef<HTMLInputElement, MoneyInputProps>(
  ({ className, ...props }, ref) => (
    <div className="relative">
      <span
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground"
        aria-hidden="true"
      >
        R$
      </span>
      <Input
        ref={ref}
        type="number"
        inputMode="decimal"
        min={0}
        step={0.01}
        className={cn(
          'input-refined min-h-[44px] bg-muted/40 pl-10 focus-visible:bg-background',
          className,
        )}
        {...props}
      />
    </div>
  ),
);
MoneyInput.displayName = 'MoneyInput';
